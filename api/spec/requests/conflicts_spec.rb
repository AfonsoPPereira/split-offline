require "rails_helper"

# One example for each row of the conflict table in docs/PLAN.md, plus the edge cases around them.
RSpec.describe "Conflicts between two devices", type: :request do
  let(:ana) { create_user("Ana") }
  let(:rui) { create_user("Rui") }
  let(:group) { create_group(ana, rui) }
  let(:id) { SecureRandom.uuid }
  let(:expense) { Expense.find(id) }

  before do
    push_as(ana, mutation("expense.create", record_id: id, changes: expense_changes(ana, rui)))
  end

  def push_as(user, *mutations)
    sign_in user
    push(group, *mutations).last
  end

  # Both devices saw version 1.
  def edit(changes, base_version: 1)
    mutation("expense.update", record_id: id, base_version:, changes:)
  end

  def money(amount_cents, split_mode = "exact")
    { amount_cents:, split_mode:, shares: { ana.id => amount_cents } }
  end

  it "keeps both when two people add different expenses" do
    push_as(rui, mutation("expense.create", changes: expense_changes(rui, ana)))
    expect(group.expenses.count).to eq(2)
  end

  it "merges edits to different fields" do
    push_as(ana, edit({ description: "Lunch" }))
    expect(push_as(rui, edit({ spent_on: "2026-12-30" }))).to include("status" => "applied", "version" => 3)
    expect(expense).to have_attributes(description: "Lunch", spent_on: Date.new(2026, 12, 30))
  end

  it "keeps the server value when both edit the same field, and asks the second person" do
    push_as(ana, edit({ description: "Lunch" }))
    result = push_as(rui, edit({ description: "Brunch" }))

    expect(result).to include("status" => "conflict", "fields" => [ "description" ])
    expect(result["record"]).to include("description" => "Lunch", "version" => 2)
    expect(expense.description).to eq("Lunch")
  end

  it "lets a delete win over a later edit" do
    push_as(ana, mutation("expense.delete", record_id: id, base_version: 1))
    result = push_as(rui, edit({ description: "Brunch" }))

    expect(result).to include("status" => "conflict", "fields" => [ "deleted" ])
    expect(result["record"]["deleted_at"]).to be_present
    expect(expense).to be_deleted
  end

  it "lets a delete win over an earlier edit" do
    push_as(ana, edit({ description: "Lunch" }))
    expect(push_as(rui, mutation("expense.delete", record_id: id, base_version: 1))).to include("status" => "applied")
    expect(expense).to be_deleted
  end

  it "treats amount and split as one field, so that shares always add up" do
    push_as(ana, edit(money(2000)))
    result = push_as(rui, edit({ amount_cents: 1000, split_mode: "exact", shares: { ana.id => 1, rui.id => 999 } }))

    expect(result).to include("status" => "conflict", "fields" => [ "money" ])
    expect(expense).to have_attributes(amount_cents: 2000, shares_by_user: { ana.id => 2000 })
  end

  it "saves the fields without a conflict and asks only about the others" do
    push_as(ana, edit(money(2000)))
    result = push_as(rui, edit(money(3000).merge(description: "Lunch")))

    expect(result).to include("status" => "conflict", "fields" => [ "money" ])
    expect(expense).to have_attributes(description: "Lunch", amount_cents: 2000)
  end

  it "does not ask when both made the same change" do
    push_as(ana, edit(money(2000)))
    expect(push_as(rui, edit(money(2000)))).to include("status" => "applied", "version" => 2)
  end

  it "accepts the choice of the second person, made after seeing the new version" do
    push_as(ana, edit(money(2000)))
    push_as(rui, edit(money(3000)))
    push_as(rui, edit(money(3000), base_version: 2))
    expect(expense.amount_cents).to eq(3000)
  end

  it "gives the same answer when the conflicting edit is sent again" do
    push_as(ana, edit(money(2000)))
    same = edit(money(3000))
    expect(push_as(rui, same)).to eq(push_as(rui, same))
    expect(expense.version).to eq(2)
  end
end

require "rails_helper"

RSpec.describe "POST /api/groups/:id/sync", type: :request do
  let(:ana) { create_user("Ana") }
  let(:rui) { create_user("Rui") }
  let(:group) { create_group(ana, rui) }
  let(:create_expense) { mutation("expense.create", changes: expense_changes(ana, rui)) }

  before { sign_in ana }

  def ledger
    [ Expense, ExpenseShare, Settlement, ProcessedMutation ].map { |model| model.order(model.primary_key).map(&:attributes) } <<
      group.reload.revision
  end

  it "applies a batch in order" do
    id = create_expense[:record_id]
    results = push(group, create_expense,
      mutation("expense.update", record_id: id, base_version: 1, changes: { description: "Lunch" }),
      mutation("settlement.create", changes: { from_id: rui.id, to_id: ana.id, amount_cents: 500, settled_on: "2026-12-27" }))

    expect(results.map { |result| result["status"] }).to eq(%w[applied applied applied])
    expect(Expense.sole).to have_attributes(id:, description: "Lunch", version: 2, revision: 2, amount_cents: 1000)
    expect(json["revision"]).to eq(3)
  end

  it "changes nothing when the same batch is sent again, and gives the same answer" do
    batch = [ create_expense,
      mutation("expense.update", record_id: create_expense[:record_id], base_version: 1, changes: { description: "Lunch" }),
      mutation("expense.delete", record_id: SecureRandom.uuid) ]
    push(group, *batch)
    before = ledger
    first_answer = json
    push(group, *batch)

    expect(ledger).to eq(before)
    expect(json).to eq(first_answer)
  end

  it "keeps deleted expenses, so that other devices can learn about the deletion" do
    push(group, create_expense, mutation("expense.delete", record_id: create_expense[:record_id], base_version: 1))
    expect(Expense.sole).to have_attributes(deleted_at: be_present, version: 2)
  end

  it "replaces the shares together with the amount" do
    push(group, create_expense, mutation("expense.update", record_id: create_expense[:record_id], base_version: 1,
      changes: { amount_cents: 700, split_mode: "exact", shares: { rui.id => 700 } }))

    expect(Expense.sole).to have_attributes(amount_cents: 700, shares_by_user: { rui.id => 700 })
  end

  describe "a rejected mutation" do
    it "does not stop the others and leaves no gap in the revisions" do
      bad = mutation("expense.create", changes: expense_changes(ana, rui, shares: { ana.id => 999 }))
      results = push(group, bad, create_expense)

      expect(results.map { |result| result["status"] }).to eq(%w[rejected applied])
      expect(results.first["error"]).to match(/add up/)
      expect(json["revision"]).to eq(1)
      expect(Expense.count).to eq(1)
    end

    {
      "a float amount" => { amount_cents: 10.5 },
      "a text amount" => { amount_cents: "1000" },
      "a negative amount" => { amount_cents: -1000 },
      "an amount of zero" => { amount_cents: 0, shares: {} },
      "an impossible date" => { spent_on: "2026-02-31" },
      "an unknown split" => { split_mode: "random" },
      "an empty description" => { description: " " },
      "an unknown field" => { group_id: SecureRandom.uuid }
    }.each do |name, overrides|
      it "is the answer to #{name}" do
        results = push(group, mutation("expense.create", changes: expense_changes(ana, rui, **overrides)))
        expect(results.sole["status"]).to eq("rejected")
        expect(Expense.count).to eq(0)
      end
    end

    it "is the answer to an amount without its split" do
      push(group, create_expense)
      results = push(group, mutation("expense.update", record_id: create_expense[:record_id], base_version: 1,
        changes: { amount_cents: 2000 }))
      expect(results.sole).to include("status" => "rejected", "error" => /change together/)
    end

    it "is the answer to people outside the group" do
      results = push(group, mutation("expense.create", changes: expense_changes(ana, create_user("Eve"))))
      expect(results.sole["error"]).to match(/member of the group/)
    end

    it "is the answer to garbage" do
      results = push(group, "x", { mutation_id: "1" }, { mutation_id: SecureRandom.uuid, type: "user.delete" })
      expect(results.map { |result| result["status"] }.uniq).to eq([ "rejected" ])
    end

    it "comes with the current record, so that the device can go back to it" do
      push(group, create_expense)
      id = create_expense[:record_id]
      results = push(group,
        mutation("expense.update", record_id: id, base_version: 1, changes: { description: "Lunch" }),
        mutation("expense.update", record_id: id, base_version: 9, changes: { description: "Brunch" }))
      expect(results.map { |result| result["status"] }).to eq(%w[applied rejected])
      expect(Expense.sole.description).to eq("Lunch")
      expect(results.last["record"]).to include("description" => "Lunch", "version" => 2, "amount_cents" => 1000)
    end
  end

  describe "isolation between groups and users" do
    it "cannot touch an expense of another group" do
      push(group, create_expense)
      other = create_group(ana, name: "Other")
      results = push(other, mutation("expense.delete", record_id: create_expense[:record_id], base_version: 1),
        mutation("expense.create", record_id: create_expense[:record_id], changes: expense_changes(ana)))

      expect(results.map { |result| result["status"] }).to eq(%w[rejected rejected])
      expect(Expense.sole).to have_attributes(group_id: group.id, deleted_at: nil)
    end

    it "does not show the result of someone else's mutation" do
      push(group, create_expense)
      sign_in rui
      expect(push(group, create_expense).sole).to include("status" => "rejected", "error" => /already used/)
    end

    it "answers 404 to people who were never members" do
      sign_in create_user("Eve")
      push(group, create_expense)
      expect(response).to have_http_status(:not_found)
    end

    it "tells former members why their changes are refused" do
      group.memberships.find_by!(user: ana).leave!
      push(group, create_expense)
      expect(response).to have_http_status(:forbidden)
      expect(json).to eq("error" => "membership_ended")
      expect(Expense.count).to eq(0)
    end
  end

  it "refuses batches that are too large" do
    post_json "/api/groups/#{group.id}/sync", mutations: [ {} ] * 101
    expect(response).to have_http_status(:unprocessable_content)
  end
end

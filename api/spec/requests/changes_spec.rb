require "rails_helper"

RSpec.describe "GET /api/groups/:id/changes", type: :request do
  let(:ana) { create_user("Ana") }
  let(:rui) { create_user("Rui") }
  let(:group) { create_group(ana, rui) }

  before { sign_in ana }

  def pull(after = 0)
    get "/api/groups/#{group.id}/changes", params: { after: }
    json
  end

  def add_expense(**overrides)
    create = mutation("expense.create", changes: expense_changes(ana, rui, **overrides))
    push(group, create)
    create[:record_id]
  end

  it "gives a new device the full group" do
    id = add_expense
    push(group, mutation("settlement.create",
      changes: { from_id: rui.id, to_id: ana.id, amount_cents: 500, settled_on: "2026-12-28" }))

    changes = pull
    expect(changes["expenses"].sole).to include("id" => id, "amount_cents" => 1000, "spent_on" => "2026-12-27",
      "version" => 1, "deleted_at" => nil, "shares" => { ana.id => 500, rui.id => 500 })
    expect(changes["settlements"].sole).to include("from_id" => rui.id, "to_id" => ana.id, "amount_cents" => 500)
    expect(changes).to include("revision" => 2, "more" => false)
  end

  it "gives only what changed after the revision, including deletions" do
    deleted = add_expense
    add_expense(description: "Unchanged")
    seen = pull["revision"]
    push(group, mutation("expense.delete", record_id: deleted, base_version: 1))

    changes = pull(seen)
    expect(changes["expenses"].sole).to include("id" => deleted, "deleted_at" => be_present)
    expect(pull(changes["revision"])).to include("expenses" => [], "settlements" => [])
  end

  it "misses nothing when the changes need several pages" do
    ids = Array.new(5) { add_expense }
    push(group, *Array.new(4) {
      mutation("settlement.create", changes: { from_id: rui.id, to_id: ana.id, amount_cents: 1, settled_on: "2026-12-28" })
    })
    ids << add_expense

    pages = [ Sync::Pull.call(group:, after: 0, page_size: 2) ]
    pages << Sync::Pull.call(group:, after: pages.last[:revision], page_size: 2) while pages.last[:more]

    expect(pages.flat_map { |page| page[:expenses].pluck(:id) }).to eq(ids)
    expect(pages.sum { |page| page[:settlements].size }).to eq(4)
    expect(pages.last[:revision]).to eq(10)
  end

  it "refuses something that is not a revision" do
    [ "abc", "-1", "1e3", "9" * 30 ].each do |value|
      pull(value)
      expect(response).to have_http_status(:unprocessable_content)
    end
  end

  it "answers 404 to people outside the group" do
    sign_in create_user("Eve")
    pull
    expect(response).to have_http_status(:not_found)
  end
end

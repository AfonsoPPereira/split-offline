require "rails_helper"

RSpec.describe DemoGroup do
  include ActiveSupport::Testing::TimeHelpers

  it "creates a group with balanced expenses" do
    group = described_class.reset!
    expect(group.memberships.count).to eq(3)
    expect(group.expenses.count).to eq(3)
  end

  it "refreshes only what is missing or a day old" do
    first = described_class.refresh!
    expect(described_class.refresh!).to be_nil
    travel 25.hours do
      expect(described_class.refresh!.id).not_to eq(first.id)
    end
  end

  it "starts over without touching the groups of real people" do
    old = described_class.reset!
    visitor = create_user("Eve")
    visitor_group = create_group(visitor, User.find_by!(email: "alice@demo.example"))
    fresh = described_class.reset!

    expect(Group.ids).to contain_exactly(fresh.id, visitor_group.id)
    expect(fresh.id).not_to eq(old.id)
    expect(visitor_group.memberships.active.pluck(:user_id)).to eq([ visitor.id ])
  end
end

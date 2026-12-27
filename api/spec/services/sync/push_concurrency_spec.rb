require "rails_helper"

# Needs real commits on several connections, so it cannot run inside the usual transaction.
RSpec.describe Sync::Push, "with several devices at once" do
  self.use_transactional_tests = false

  after { ApplicationRecord.connection.execute("TRUNCATE users, groups CASCADE") }

  let(:ana) { create_user("Ana") }
  let(:group) { create_group(ana) }

  def in_threads(count)
    group
    Array.new(count) { |index| Thread.new { ApplicationRecord.connection_pool.with_connection { yield index } } }.map(&:value)
  end

  def push_in_thread(*mutations)
    described_class.call(group: Group.find(group.id), user: ana, mutations: mutations.map { |data| JSON.parse(data.to_json) })
  end

  it "gives every change its own revision, without gaps" do
    in_threads(4) { push_in_thread(*Array.new(5) { mutation("expense.create", changes: expense_changes(ana)) }) }

    expect(Expense.order(:revision).pluck(:revision)).to eq((1..20).to_a)
    expect(group.reload.revision).to eq(20)
  end

  it "applies a mutation once when a retry overlaps with the first attempt" do
    same = mutation("expense.create", changes: expense_changes(ana))
    results = in_threads(4) { push_in_thread(same) }

    expect(results.uniq.size).to eq(1)
    expect(Expense.count).to eq(1)
    expect(group.reload.revision).to eq(1)
  end
end

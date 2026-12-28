# The public demo: invented people, and data that anyone may change until the next reset.
class DemoGroup
  PASSWORD = "split-offline-demo".freeze
  PEOPLE = { "Alice" => "alice@demo.example", "Bruno" => "bruno@demo.example", "Carla" => "carla@demo.example" }.freeze

  LIFETIME = 1.day

  def self.enabled? = ENV["DEMO"] == "true"
  def self.account?(user) = enabled? && PEOPLE.value?(user.email)

  def self.reset! = new.reset!

  # For hosts without scheduled jobs: runs on every start, and only acts once a day.
  def self.refresh!
    reset! if User.where(email: PEOPLE.values, created_at: LIFETIME.ago..).count < PEOPLE.size
  end

  def reset!
    ApplicationRecord.transaction do
      remove_previous
      users = PEOPLE.map { |name, email| User.create!(name:, email:, password: PASSWORD) }
      group = Group.create!(name: "Weekend in Porto", currency: "EUR")
      users.each_with_index { |user, index| group.add_member!(user, role: index.zero? ? "owner" : "member") }
      add_expenses(group, users)
      group
    end
  end

  private

  # A new group and new accounts each time: reusing the IDs would restart the revisions,
  # and devices that saw the old group would think they are up to date.
  def remove_previous
    User.where(email: PEOPLE.values).find_each do |user|
      Group.where(id: user.memberships.owner.select(:group_id)).delete_all
      user.reload.anonymize!
    end
  end

  def add_expenses(group, users)
    alice, bruno, carla = users
    mutations = [
      expense(alice, "Apartment", 24_000, users),
      expense(bruno, "Dinner by the river", 7_450, users),
      expense(carla, "Train tickets", 5_000, [ bruno, carla ])
    ]
    results = Sync::Push.call(group:, user: alice, mutations:)
    raise "Demo data was refused: #{results}" unless results.all? { |result| result["status"] == "applied" }
  end

  def expense(payer, description, amount_cents, members)
    base, extra = amount_cents.divmod(members.size)
    shares = members.map(&:id).sort.each_with_index.to_h { |id, index| [ id, base + (index < extra ? 1 : 0) ] }
    {
      "mutation_id" => SecureRandom.uuid, "type" => "expense.create", "record_id" => SecureRandom.uuid, "base_version" => 0,
      "changes" => { "payer_id" => payer.id, "description" => description, "amount_cents" => amount_cents,
                     "split_mode" => "equal", "shares" => shares, "spent_on" => Date.current.iso8601 }
    }
  end
end

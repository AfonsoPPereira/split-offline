module SyncHelpers
  def mutation(type, record_id: SecureRandom.uuid, base_version: 0, changes: {})
    { mutation_id: SecureRandom.uuid, type:, record_id:, base_version:, changes: }
  end

  # Overrides are not checked, so that specs can send wrong values.
  def expense_changes(payer, *others, **overrides)
    amount_cents = 1000
    users = [ payer, *others ]
    base, extra = amount_cents.divmod(users.size)
    shares = users.map(&:id).sort.each_with_index.to_h { |id, index| [ id, base + (index < extra ? 1 : 0) ] }
    { payer_id: payer.id, description: "Dinner", amount_cents:, split_mode: "equal", shares:,
      spent_on: "2026-12-27" }.merge(overrides)
  end

  def push(group, *mutations)
    post_json "/api/groups/#{group.id}/sync", mutations: mutations
    json["results"]
  end
end

RSpec.configure { |config| config.include SyncHelpers }

class Settlement < ApplicationRecord
  include LedgerEntry

  belongs_to :from, class_name: "User"
  belongs_to :to, class_name: "User"

  validates :settled_on, presence: true
  validates :to_id, comparison: { other_than: :from_id, message: "must be a different person" }
  validate { validate_members(:base, [ from_id, to_id ].uniq) }

  def as_sync_json
    { id:, from_id:, to_id:, amount_cents:, settled_on: settled_on.iso8601, version:, deleted_at: deleted_at&.iso8601 }
  end
end

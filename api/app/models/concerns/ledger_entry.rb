# A row of a group's shared ledger, synced to every member's devices.
module LedgerEntry
  extend ActiveSupport::Concern

  MAX_AMOUNT_CENTS = 1_000_000_000

  included do
    belongs_to :group

    validates :amount_cents, numericality: { only_integer: true, in: 1..MAX_AMOUNT_CENTS }
  end

  def deleted? = deleted_at.present?

  private

  # Former members are allowed: an expense made offline can arrive after someone left.
  def validate_members(attribute, user_ids)
    return if (user_ids - group.memberships.where(user_id: user_ids).pluck(:user_id)).empty?

    errors.add(attribute, "must be a member of the group")
  end
end

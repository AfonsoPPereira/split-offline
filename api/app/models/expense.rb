class Expense < ApplicationRecord
  include LedgerEntry

  belongs_to :payer, class_name: "User"
  has_many :shares, class_name: "ExpenseShare", autosave: true, dependent: :delete_all

  enum :split_mode, { equal: "equal", exact: "exact" }, prefix: true, validate: true
  normalizes :description, with: ->(text) { text.strip }

  validates :description, presence: true, length: { maximum: 120 }
  validates :spent_on, presence: true
  validate { validate_members(:payer_id, [ payer_id ]) }
  validate { validate_members(:shares, current_shares.map(&:user_id)) }
  validate :shares_add_up

  # An amount without its split could leave shares that do not add up, so they are one field.
  FIELD_GROUPS = {
    "money" => %w[amount_cents split_mode shares],
    "payer_id" => %w[payer_id],
    "description" => %w[description],
    "spent_on" => %w[spent_on]
  }.freeze

  def track_field_versions(changed)
    groups = FIELD_GROUPS.select { |_, attributes| attributes.intersect?(changed) }.keys
    self.field_versions = field_versions.merge(groups.index_with(version))
  end

  # Takes { user_id => cents } and replaces all the shares.
  def shares_by_user=(amounts)
    shares.each { |share| share.mark_for_destruction unless amounts.key?(share.user_id) }
    amounts.each do |user_id, cents|
      share = shares.find { |existing| existing.user_id == user_id } || shares.build(user_id:)
      share.amount_cents = cents
    end
  end

  def shares_by_user = current_shares.sort_by(&:user_id).to_h { |share| [ share.user_id, share.amount_cents ] }

  def as_sync_json
    {
      id:, payer_id:, description:, amount_cents:, split_mode:, shares: shares_by_user,
      spent_on: spent_on.iso8601, version:, deleted_at: deleted_at&.iso8601
    }
  end

  private

  def current_shares = shares.reject(&:marked_for_destruction?)

  def shares_add_up
    return if current_shares.any? && current_shares.sum { |share| share.amount_cents.to_i } == amount_cents

    errors.add(:shares, "must add up to the total")
  end
end

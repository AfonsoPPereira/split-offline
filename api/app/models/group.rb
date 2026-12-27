class Group < ApplicationRecord
  CURRENCIES = %w[EUR USD GBP CHF BRL].freeze

  has_many :memberships
  has_many :invites
  has_many :expenses
  has_many :settlements

  normalizes :name, with: ->(name) { name.strip }

  validates :name, presence: true, length: { maximum: 80 }
  validates :currency, inclusion: { in: CURRENCIES }

  # Someone who left and comes back gets the same membership, and so the same history.
  def add_member!(user, role: "member")
    with_lock do
      membership = memberships.find_or_initialize_by(user:)
      membership.role = role if membership.new_record?
      membership.update!(left_at: nil)
    end
    ChangesChannel.announce(self, members_changed: true)
  end
end

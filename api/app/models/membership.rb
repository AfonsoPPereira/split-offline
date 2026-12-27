class Membership < ApplicationRecord
  belongs_to :group
  belongs_to :user

  enum :role, { member: "member", owner: "owner" }, validate: true
  scope :active, -> { where(left_at: nil) }

  def leave!
    update!(left_at: Time.current)
    ChangesChannel.announce(group, members_changed: true)
  end
end

class User < ApplicationRecord
  has_secure_password

  has_many :sessions, dependent: :delete_all
  has_many :memberships
  has_many :groups, -> { merge(Membership.active) }, through: :memberships

  normalizes :email, with: ->(email) { email.strip.downcase }
  normalizes :name, with: ->(name) { name.strip }

  validates :email, presence: true, uniqueness: true, length: { maximum: 254 },
    format: { with: URI::MailTo::EMAIL_REGEXP, allow_blank: true }
  validates :name, presence: true, length: { maximum: 60 }
  validates :password, length: { minimum: 10 }, allow_nil: true

  # Other members' ledgers mention this person, so the row stays, without personal data.
  def anonymize!
    transaction do
      sessions.delete_all
      memberships.active.find_each(&:leave!)
      update!(email: "deleted-#{id}@invalid.example", name: "Deleted user", password: SecureRandom.base58(32))
    end
  end
end

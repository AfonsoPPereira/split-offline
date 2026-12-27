class Session < ApplicationRecord
  include TokenAuthenticated

  LIFETIME = 90.days

  belongs_to :user
  attribute :expires_at, default: -> { LIFETIME.from_now }
end

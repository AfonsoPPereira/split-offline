class Invite < ApplicationRecord
  include TokenAuthenticated

  LIFETIME = 7.days

  belongs_to :group
  attribute :expires_at, default: -> { LIFETIME.from_now }
end

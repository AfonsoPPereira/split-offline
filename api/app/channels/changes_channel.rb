# Tells a user's devices which group has something new. It never carries the data itself:
# a lost message costs nothing, because the next pull brings everything.
class ChangesChannel < ApplicationCable::Channel
  # One stream per user. Members are looked up for each message, so someone who leaves
  # a group stops getting its messages at once.
  def self.announce(group, members_changed: false)
    message = { group_id: group.id, revision: group.revision, members_changed: }
    group.memberships.active.pluck(:user_id).each { |user_id| broadcast_to(user_id, message) }
  end

  def subscribed
    stream_for current_user.id
  end
end

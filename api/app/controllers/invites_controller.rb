class InvitesController < ApplicationController
  rate_limit to: 20, within: 10.minutes, only: :accept

  def create
    invite = current_group.invites.create!
    render json: { token: invite.token, expires_at: invite.expires_at }, status: :created
  end

  def accept
    invite = Invite.find_by_token(params[:token]) or raise ActiveRecord::RecordNotFound
    invite.group.add_member!(current_user)
    render json: { group_id: invite.group_id }
  end
end

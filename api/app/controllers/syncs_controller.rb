class SyncsController < ApplicationController
  before_action :check_membership

  def create
    # Checked value by value in Sync::Mutation, which is stricter than strong parameters.
    mutations = request.request_parameters["mutations"]
    unless mutations.is_a?(Array) && mutations.size <= Sync::Push::MAX_MUTATIONS
      return render json: { error: "invalid", details: { mutations: [ "must be a list of up to 100" ] } },
        status: :unprocessable_content
    end

    results = Sync::Push.call(group: current_group, user: current_user, mutations:)
    render json: { results:, revision: current_group.revision }
  end

  private

  # People who left may still have changes on their device. They already know the group,
  # so a clear message reveals nothing. Everyone else gets 404.
  def check_membership
    return unless current_user.memberships.where.not(left_at: nil).exists?(group_id: params.expect(:group_id))

    render json: { error: "membership_ended" }, status: :forbidden
  end
end

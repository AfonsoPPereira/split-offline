class MembershipsController < ApplicationController
  def destroy
    current_group.memberships.active.find_by!(user: current_user).leave!
    head :no_content
  end
end

class GroupsController < ApplicationController
  def index
    render json: current_user.groups.order(:name).map { |group| group_json(group) }
  end

  def show
    render json: group_json(current_user.groups.find(params.expect(:id)))
  end

  # The device creates the ID, so a group can be created offline and sent again safely.
  def create
    attributes = params.expect(group: %i[id name currency])
    group = current_user.groups.find_by(id: attributes[:id])
    return render json: group_json(group) if group

    group = Group.transaction do
      Group.create!(attributes).tap { |new_group| new_group.add_member!(current_user, role: "owner") }
    end
    render json: group_json(group), status: :created
  rescue ActiveRecord::RecordNotUnique
    render json: { error: "id_taken" }, status: :conflict
  end

  private

  def group_json(group)
    members = group.memberships.includes(:user).map do |membership|
      { user_id: membership.user_id, name: membership.user.name, role: membership.role, active: membership.left_at.nil? }
    end
    group.slice(:id, :name, :currency).merge(members:)
  end
end

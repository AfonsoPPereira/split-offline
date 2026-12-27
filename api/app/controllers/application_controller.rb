class ApplicationController < ActionController::API
  include ActionController::Cookies

  SESSION_COOKIE = :split_offline_session

  before_action :require_json
  before_action :authenticate

  rescue_from ActiveRecord::RecordNotFound do
    render json: { error: "not_found" }, status: :not_found
  end
  rescue_from ActiveRecord::RecordInvalid do |error|
    render json: { error: "invalid", details: error.record.errors.to_hash }, status: :unprocessable_content
  end
  rescue_from ActionController::ParameterMissing do |error|
    render json: { error: "invalid", details: { error.param => [ "is missing" ] } }, status: :unprocessable_content
  end

  private

  attr_reader :current_session

  def current_user = current_session&.user

  def authenticate
    @current_session = Session.find_by_token(cookies[SESSION_COOKIE])
    render json: { error: "unauthenticated" }, status: :unauthorized unless @current_session
  end

  # CSRF protection, with SameSite=Lax: a form on another site cannot send JSON.
  def require_json
    return if request.get? || request.head? || request.media_type == "application/json"

    render json: { error: "json_required" }, status: :unsupported_media_type
  end

  def start_session(user)
    session = user.sessions.create!
    cookies[SESSION_COOKIE] = {
      value: session.token, expires: session.expires_at, httponly: true, same_site: :lax, secure: Rails.env.production?
    }
  end

  # Goes through the user's own groups: for others, a group that exists looks like one that does not.
  def current_group
    @current_group ||= current_user.groups.find(params.expect(:group_id))
  end
end

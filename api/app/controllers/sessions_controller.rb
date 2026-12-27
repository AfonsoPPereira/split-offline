class SessionsController < ApplicationController
  skip_before_action :authenticate, only: :create
  rate_limit to: 10, within: 3.minutes, only: :create

  def create
    credentials = params.expect(session: %i[email password])
    # Takes the same time whether or not the email exists.
    user = User.authenticate_by(email: credentials[:email].to_s, password: credentials[:password].to_s)
    return render json: { error: "wrong_credentials" }, status: :unauthorized unless user

    start_session(user)
    render json: user.slice(:id, :email, :name), status: :created
  end

  def destroy
    current_session.destroy!
    cookies.delete(SESSION_COOKIE)
    head :no_content
  end
end

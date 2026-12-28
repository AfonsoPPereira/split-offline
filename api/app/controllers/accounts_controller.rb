class AccountsController < ApplicationController
  skip_before_action :authenticate, only: :create
  rate_limit to: 10, within: 10.minutes, only: :create

  def show
    render json: account_json(current_user)
  end

  def create
    user = User.create!(params.expect(account: %i[email password name]))
    start_session(user)
    render json: account_json(user), status: :created
  end

  def destroy
    return render json: { error: "demo_account" }, status: :forbidden if DemoGroup.account?(current_user)

    unless current_user.authenticate(params[:password].to_s)
      return render json: { error: "wrong_password" }, status: :unprocessable_content
    end

    current_user.anonymize!
    cookies.delete(SESSION_COOKIE)
    head :no_content
  end

  private

  def account_json(user) = user.slice(:id, :email, :name)
end

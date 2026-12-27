module ApiHelpers
  PASSWORD = "correct horse battery".freeze

  def create_user(name = "Ana")
    User.create!(name:, email: "#{name.downcase}-#{SecureRandom.hex(4)}@example.com", password: PASSWORD)
  end

  def create_group(*users, name: "Trip")
    Group.create!(name:, currency: "EUR").tap { |group| users.each { |user| group.add_member!(user) } }
  end

  # Sets the cookie directly, so that a spec can switch between users.
  def sign_in(user)
    cookies[ApplicationController::SESSION_COOKIE.to_s] = user.sessions.create!.token
  end

  def post_json(path, body = {}) = post(path, params: body, as: :json)
  def delete_json(path, body = {}) = delete(path, params: body, as: :json)
  def json = response.parsed_body
end

RSpec.configure { |config| config.include ApiHelpers }

require "rails_helper"

RSpec.describe "Accounts and sessions", type: :request do
  let(:password) { ApiHelpers::PASSWORD }

  it "signs up and stays signed in" do
    post_json "/api/account", account: { email: " Ana@Example.com ", password:, name: "Ana" }

    expect(response).to have_http_status(:created)
    expect(response.headers["Set-Cookie"]).to match(/httponly/i).and match(/samesite=lax/i)
    get "/api/account"
    expect(json).to include("email" => "ana@example.com", "name" => "Ana")
    expect(json.keys).to contain_exactly("id", "email", "name")
  end

  it "explains what is wrong with a sign-up" do
    post_json "/api/account", account: { email: "ana", password: "short", name: "" }

    expect(response).to have_http_status(:unprocessable_content)
    expect(json["details"].keys).to contain_exactly("email", "password", "name")
  end

  it "signs in, then out" do
    user = create_user
    post_json "/api/session", session: { email: user.email.upcase, password: }
    expect(response).to have_http_status(:created)

    delete_json "/api/session"
    expect(user.sessions).to be_empty
    get "/api/account"
    expect(response).to have_http_status(:unauthorized)
  end

  it "gives the same answer for a wrong password and an unknown email" do
    post_json "/api/session", session: { email: create_user.email, password: "wrong password" }
    wrong_password = [ response.status, response.body ]
    post_json "/api/session", session: { email: "nobody@example.com", password: }

    expect([ response.status, response.body ]).to eq(wrong_password)
    expect(response).to have_http_status(:unauthorized)
  end

  it "refuses an expired session" do
    user = create_user
    sign_in user
    user.sessions.sole.update!(expires_at: 1.second.ago)

    get "/api/account"
    expect(response).to have_http_status(:unauthorized)
  end

  it "stores only the digest of the session token" do
    session = create_user.sessions.create!
    expect(session.attributes.values).not_to include(session.token)
  end

  it "refuses requests that a form on another site could send" do
    post "/api/session", params: { session: { email: "a@example.com", password: } }
    expect(response).to have_http_status(:unsupported_media_type)
  end

  describe "deleting the account" do
    let(:user) { create_user }

    before { sign_in user }

    it "removes personal data and keeps the ledger of the others" do
      group = create_group(user, create_user("Rui"))
      delete_json "/api/account", password: password

      expect(response).to have_http_status(:no_content)
      expect(user.reload).to have_attributes(name: "Deleted user", email: /\Adeleted-/)
      expect(user.sessions).to be_empty
      expect(group.memberships.active.count).to eq(1)
    end

    it "needs the password" do
      delete_json "/api/account", password: "wrong password"

      expect(response).to have_http_status(:unprocessable_content)
      expect(user.reload.name).to eq("Ana")
    end
  end
end

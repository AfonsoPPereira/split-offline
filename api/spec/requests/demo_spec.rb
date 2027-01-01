require "rails_helper"

RSpec.describe "Public demo", type: :request do
  before { allow(DemoGroup).to receive(:enabled?).and_return(true) }

  it "gives accounts that can sign in" do
    DemoGroup.reset!
    get "/api/demo"
    demo = json
    expect(demo["people"].pluck("name")).to eq(%w[Alice Bruno Carla])

    post_json "/api/session", session: { email: demo["people"].first["email"], password: demo["password"] }
    expect(response).to have_http_status(:created)
  end

  it "does not let a visitor delete an account that others use" do
    DemoGroup.reset!
    sign_in(User.find_by!(email: "alice@demo.example"))
    delete_json "/api/account", password: DemoGroup::PASSWORD
    expect(response).to have_http_status(:forbidden)
    expect(User.exists?(email: "alice@demo.example")).to be(true)
  end

  it "says nothing on other installations" do
    allow(DemoGroup).to receive(:enabled?).and_return(false)
    get "/api/demo"
    expect(response).to have_http_status(:no_content)
  end
end

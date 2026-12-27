require "rails_helper"

RSpec.describe "Groups and invites", type: :request do
  let(:ana) { create_user("Ana") }
  let(:rui) { create_user("Rui") }

  it "creates a group with its owner" do
    sign_in ana
    post_json "/api/groups", group: { name: "Home", currency: "EUR" }

    expect(response).to have_http_status(:created)
    expect(json).to include("name" => "Home", "currency" => "EUR")
    expect(json["members"]).to eq([ { "user_id" => ana.id, "name" => "Ana", "role" => "owner", "active" => true } ])
  end

  it "keeps the ID from the device, and creates the group once" do
    id = SecureRandom.uuid
    sign_in ana
    2.times { post_json "/api/groups", group: { id:, name: "Home", currency: "EUR" } }

    expect(response).to have_http_status(:ok)
    expect(json["id"]).to eq(id)
    expect(Group.sole.memberships.count).to eq(1)
  end

  it "does not reveal or change a group of someone else with the same ID" do
    group = create_group(ana, name: "Secret")
    sign_in rui
    post_json "/api/groups", group: { id: group.id, name: "Mine", currency: "EUR" }

    expect(response).to have_http_status(:conflict)
    expect(response.body).not_to include("Secret")
    expect(group.reload.memberships.pluck(:user_id)).to eq([ ana.id ])
  end

  it "lists only the user's own groups" do
    create_group(rui, name: "Secret")
    create_group(ana, name: "Mine")
    sign_in ana

    get "/api/groups"
    expect(json.map { |group| group["name"] }).to eq([ "Mine" ])
  end

  it "needs a session" do
    get "/api/groups"
    expect(response).to have_http_status(:unauthorized)
  end

  describe "for someone who is not a member" do
    let(:group) { create_group(ana) }

    before { sign_in rui }

    it "answers 404 everywhere, exactly as for a group that does not exist" do
      get "/api/groups/#{group.id}"
      expect(response).to have_http_status(:not_found)
      body = response.body
      get "/api/groups/#{SecureRandom.uuid}"
      expect(response.body).to eq(body)

      post_json "/api/groups/#{group.id}/invites"
      expect(response).to have_http_status(:not_found)
      delete_json "/api/groups/#{group.id}/membership"
      expect(response).to have_http_status(:not_found)
    end
  end

  describe "invites" do
    let(:group) { create_group(ana) }

    def invite_token
      sign_in ana
      post_json "/api/groups/#{group.id}/invites"
      json["token"]
    end

    it "lets someone join, and joining twice changes nothing" do
      token = invite_token
      sign_in rui
      2.times { post_json "/api/invites/accept", token: token }

      expect(json).to eq("group_id" => group.id)
      expect(group.memberships.pluck(:user_id)).to contain_exactly(ana.id, rui.id)
    end

    it "does not make the owner a normal member" do
      group.memberships.sole.update!(role: "owner")
      post_json "/api/invites/accept", token: invite_token
      expect(group.memberships.sole).to be_owner
    end

    it "refuses expired and unknown tokens" do
      token = invite_token
      group.invites.update_all(expires_at: 1.second.ago)
      sign_in rui

      [ token, "unknown", nil, { a: 1 } ].each do |value|
        post_json "/api/invites/accept", token: value
        expect(response).to have_http_status(:not_found)
      end
    end
  end

  it "gives no access after leaving, and the same membership after coming back" do
    group = create_group(ana, rui)
    membership = group.memberships.find_by!(user: rui)
    sign_in rui
    delete_json "/api/groups/#{group.id}/membership"
    get "/api/groups/#{group.id}"
    expect(response).to have_http_status(:not_found)

    group.add_member!(rui)
    expect(membership.reload.left_at).to be_nil
  end
end

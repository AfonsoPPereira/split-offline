require "rails_helper"

RSpec.describe ChangesChannel, type: :channel do
  let(:ana) { create_user("Ana") }

  it "streams only the user's own messages" do
    stub_connection current_user: ana
    subscribe
    expect(subscription).to be_confirmed
    expect(subscription).to have_stream_from(described_class.broadcasting_for(ana.id))
  end
end

RSpec.describe ApplicationCable::Connection, type: :channel do
  it "accepts a session cookie and refuses anything else" do
    ana = create_user("Ana")
    cookies[ApplicationController::SESSION_COOKIE] = ana.sessions.create!.token
    connect "/api/cable"
    expect(connection.current_user).to eq(ana)

    cookies[ApplicationController::SESSION_COOKIE] = "wrong"
    expect { connect "/api/cable" }.to have_rejected_connection
  end
end

RSpec.describe "Announcing changes", type: :request do
  let(:ana) { create_user("Ana") }
  let(:rui) { create_user("Rui") }
  let(:group) { create_group(ana, rui) }
  let(:create_expense) { mutation("expense.create", changes: expense_changes(ana, rui)) }

  before do
    group
    sign_in ana
  end

  # The full stream name: given a plain ID, the matcher would look at a stream that never exists.
  def messages_to(user) = have_broadcasted_to(ChangesChannel.broadcasting_for(user.id))

  it "sends the new revision, without data, to every member" do
    expect { push(group, create_expense) }.to messages_to(rui)
      .with({ group_id: group.id, revision: 1, members_changed: false }).exactly(:once)
  end

  it "stays quiet when nothing changed, such as after a retry" do
    push(group, create_expense)
    expect { push(group, create_expense) }.not_to messages_to(rui)
  end

  it "tells members about people who join, and former members nothing" do
    expect { group.add_member!(create_user("Marta")) }.to messages_to(ana)
    group.memberships.find_by!(user: rui).leave!
    expect { push(group, create_expense) }.not_to messages_to(rui)
  end
end

# Tells the web app which accounts anyone may use. Only exists on the public demo.
class DemoController < ApplicationController
  skip_before_action :authenticate

  def show
    return head :no_content unless DemoGroup.enabled?

    render json: { password: DemoGroup::PASSWORD, people: DemoGroup::PEOPLE.map { |name, email| { name:, email: } } }
  end
end

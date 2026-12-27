class ChangesController < ApplicationController
  def index
    after = Integer(params.fetch(:after, 0), 10, exception: false)
    unless after&.between?(0, 2**63 - 1)
      return render json: { error: "invalid", details: { after: [ "must be a revision" ] } }, status: :unprocessable_content
    end

    render json: Sync::Pull.call(group: current_group, after:)
  end
end

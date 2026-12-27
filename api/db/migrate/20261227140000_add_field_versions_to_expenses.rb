class AddFieldVersionsToExpenses < ActiveRecord::Migration[8.1]
  def change
    # The version in which each field last changed. A single version per row could not tell
    # an edit to the same field from an edit to another one.
    add_column :expenses, :field_versions, :jsonb, null: false, default: {}
  end
end

class CreateLedger < ActiveRecord::Migration[8.1]
  def change
    create_table :expenses, id: :uuid do |t|
      t.references :group, type: :uuid, null: false, foreign_key: { on_delete: :cascade }, index: false
      t.references :payer, type: :uuid, null: false, foreign_key: { to_table: :users }
      t.string :description, null: false
      t.integer :amount_cents, null: false
      t.string :split_mode, null: false
      t.date :spent_on, null: false
      t.integer :version, null: false, default: 1
      t.bigint :revision, null: false
      t.datetime :deleted_at
      t.timestamps
      t.index %i[group_id revision]
      t.check_constraint "amount_cents > 0", name: "expenses_amount_positive"
    end

    create_table :expense_shares do |t|
      t.references :expense, type: :uuid, null: false, foreign_key: { on_delete: :cascade }, index: false
      t.references :user, type: :uuid, null: false, foreign_key: true
      t.integer :amount_cents, null: false
      t.index %i[expense_id user_id], unique: true
      t.check_constraint "amount_cents >= 0", name: "expense_shares_amount_not_negative"
    end

    create_table :settlements, id: :uuid do |t|
      t.references :group, type: :uuid, null: false, foreign_key: { on_delete: :cascade }, index: false
      t.references :from, type: :uuid, null: false, foreign_key: { to_table: :users }
      t.references :to, type: :uuid, null: false, foreign_key: { to_table: :users }
      t.integer :amount_cents, null: false
      t.date :settled_on, null: false
      t.integer :version, null: false, default: 1
      t.bigint :revision, null: false
      t.datetime :deleted_at
      t.timestamps
      t.index %i[group_id revision]
      t.check_constraint "amount_cents > 0", name: "settlements_amount_positive"
      t.check_constraint "from_id <> to_id", name: "settlements_two_people"
    end

    create_table :processed_mutations, id: false do |t|
      t.uuid :mutation_id, null: false, primary_key: true
      t.references :group, type: :uuid, null: false, foreign_key: { on_delete: :cascade }
      t.references :user, type: :uuid, null: false, foreign_key: true
      t.jsonb :result, null: false
      t.datetime :created_at, null: false
    end
  end
end

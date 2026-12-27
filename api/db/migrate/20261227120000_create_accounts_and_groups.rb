class CreateAccountsAndGroups < ActiveRecord::Migration[8.1]
  def change
    create_table :users, id: :uuid do |t|
      t.string :email, null: false, index: { unique: true }
      t.string :password_digest, null: false
      t.string :name, null: false
      t.timestamps
    end

    # Only digests are stored: a leaked database does not contain usable tokens.
    create_table :sessions do |t|
      t.references :user, type: :uuid, null: false, foreign_key: { on_delete: :cascade }
      t.string :token_digest, null: false, index: { unique: true }
      t.datetime :expires_at, null: false
      t.timestamps
    end

    create_table :groups, id: :uuid do |t|
      t.string :name, null: false
      t.string :currency, null: false, limit: 3
      t.bigint :revision, null: false, default: 0
      t.timestamps
    end

    create_table :memberships do |t|
      t.references :group, type: :uuid, null: false, foreign_key: { on_delete: :cascade }, index: false
      t.references :user, type: :uuid, null: false, foreign_key: true
      t.string :role, null: false, default: "member"
      # Members who leave stay listed: old expenses still mention them.
      t.datetime :left_at
      t.timestamps
      t.index %i[group_id user_id], unique: true
    end

    create_table :invites do |t|
      t.references :group, type: :uuid, null: false, foreign_key: { on_delete: :cascade }
      t.string :token_digest, null: false, index: { unique: true }
      t.datetime :expires_at, null: false
      t.timestamps
    end
  end
end

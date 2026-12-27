# This file is auto-generated from the current state of the database. Instead
# of editing this file, please use the migrations feature of Active Record to
# incrementally modify your database, and then regenerate this schema definition.
#
# This file is the source Rails uses to define your schema when running `bin/rails
# db:schema:load`. When creating a new database, `bin/rails db:schema:load` tends to
# be faster and is potentially less error prone than running all of your
# migrations from scratch. Old migrations may fail to apply correctly if those
# migrations use external dependencies or application code.
#
# It's strongly recommended that you check this file into your version control system.

ActiveRecord::Schema[8.1].define(version: 2026_12_27_140000) do
  # These are extensions that must be enabled in order to support this database
  enable_extension "pg_catalog.plpgsql"

  create_table "expense_shares", force: :cascade do |t|
    t.uuid "expense_id", null: false
    t.uuid "user_id", null: false
    t.integer "amount_cents", null: false
    t.index ["expense_id", "user_id"], name: "index_expense_shares_on_expense_id_and_user_id", unique: true
    t.index ["user_id"], name: "index_expense_shares_on_user_id"
    t.check_constraint "amount_cents >= 0", name: "expense_shares_amount_not_negative"
  end

  create_table "expenses", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "group_id", null: false
    t.uuid "payer_id", null: false
    t.string "description", null: false
    t.integer "amount_cents", null: false
    t.string "split_mode", null: false
    t.date "spent_on", null: false
    t.integer "version", default: 1, null: false
    t.bigint "revision", null: false
    t.datetime "deleted_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.jsonb "field_versions", default: {}, null: false
    t.index ["group_id", "revision"], name: "index_expenses_on_group_id_and_revision"
    t.index ["payer_id"], name: "index_expenses_on_payer_id"
    t.check_constraint "amount_cents > 0", name: "expenses_amount_positive"
  end

  create_table "groups", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.string "name", null: false
    t.string "currency", limit: 3, null: false
    t.bigint "revision", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
  end

  create_table "invites", force: :cascade do |t|
    t.uuid "group_id", null: false
    t.string "token_digest", null: false
    t.datetime "expires_at", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["group_id"], name: "index_invites_on_group_id"
    t.index ["token_digest"], name: "index_invites_on_token_digest", unique: true
  end

  create_table "memberships", force: :cascade do |t|
    t.uuid "group_id", null: false
    t.uuid "user_id", null: false
    t.string "role", default: "member", null: false
    t.datetime "left_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["group_id", "user_id"], name: "index_memberships_on_group_id_and_user_id", unique: true
    t.index ["user_id"], name: "index_memberships_on_user_id"
  end

  create_table "processed_mutations", primary_key: "mutation_id", id: :uuid, default: nil, force: :cascade do |t|
    t.uuid "group_id", null: false
    t.uuid "user_id", null: false
    t.jsonb "result", null: false
    t.datetime "created_at", null: false
    t.index ["group_id"], name: "index_processed_mutations_on_group_id"
    t.index ["user_id"], name: "index_processed_mutations_on_user_id"
  end

  create_table "sessions", force: :cascade do |t|
    t.uuid "user_id", null: false
    t.string "token_digest", null: false
    t.datetime "expires_at", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["token_digest"], name: "index_sessions_on_token_digest", unique: true
    t.index ["user_id"], name: "index_sessions_on_user_id"
  end

  create_table "settlements", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "group_id", null: false
    t.uuid "from_id", null: false
    t.uuid "to_id", null: false
    t.integer "amount_cents", null: false
    t.date "settled_on", null: false
    t.integer "version", default: 1, null: false
    t.bigint "revision", null: false
    t.datetime "deleted_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["from_id"], name: "index_settlements_on_from_id"
    t.index ["group_id", "revision"], name: "index_settlements_on_group_id_and_revision"
    t.index ["to_id"], name: "index_settlements_on_to_id"
    t.check_constraint "amount_cents > 0", name: "settlements_amount_positive"
    t.check_constraint "from_id <> to_id", name: "settlements_two_people"
  end

  create_table "users", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.string "email", null: false
    t.string "password_digest", null: false
    t.string "name", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["email"], name: "index_users_on_email", unique: true
  end

  add_foreign_key "expense_shares", "expenses", on_delete: :cascade
  add_foreign_key "expense_shares", "users"
  add_foreign_key "expenses", "groups", on_delete: :cascade
  add_foreign_key "expenses", "users", column: "payer_id"
  add_foreign_key "invites", "groups", on_delete: :cascade
  add_foreign_key "memberships", "groups", on_delete: :cascade
  add_foreign_key "memberships", "users"
  add_foreign_key "processed_mutations", "groups", on_delete: :cascade
  add_foreign_key "processed_mutations", "users"
  add_foreign_key "sessions", "users", on_delete: :cascade
  add_foreign_key "settlements", "groups", on_delete: :cascade
  add_foreign_key "settlements", "users", column: "from_id"
  add_foreign_key "settlements", "users", column: "to_id"
end

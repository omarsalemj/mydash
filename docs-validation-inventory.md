# Input inventory: instant validation (mydash)

Every input in the dashboard, the rule that fits it, and where it stands.
`kind` is the shared `FieldKind` from `src/manage/fieldRules.ts`; limits in
brackets are the ones the API itself enforces (mirrored exactly).

Status: **done** = uses `ValidatedField` / `ValidatedTextArea` with shared rules
and a save guard built from the same rules. **pending** = still the old markup.

## Where the branch stands

Every screen with data-entry inputs is now on the shared pattern:

- CategoriesPage: name ar/en
- AddOnsPage: name ar/en, price
- PaymentsPage: method name ar/en, account handle, instructions ar/en (all three methods)
- StaffPage: full name, invitation email, phone
- MenuItemsPage: name ar/en, description ar/en, base price, and every size and add-on row (name ar/en, price)
- RolesPage: name, description
- OffersPage: title ar/en, description ar/en, price, start/end, and the quantity of every item row
- DailyOffersPage: title ar/en, description ar/en, daily start/end, campaign start/end, percentage, and every override price
- CouponsPage: code, title ar/en, discount, max discount, minimum order, both use caps, start/end
- BranchesPage: name ar/en, address, phone, latitude, longitude, sort order, and the delivery card's base fee, per-km fee and radius
- SettingsPage: restaurant name, phone, address, weekday and Friday opening hours
- LoyaltyPage: program name ar/en, point value, minimum redemption, max discount, expiry, points per block, block amount, points per order, nth-order milestone and bonus, signup and referral bonuses, every price range, every tier (code, names, minimum, multiplier), streak window and grace, every milestone (orders, badge ar/en, multiplier, bonus), the simulator's four inputs, and the whole rewards form (cost, title ar/en, description ar/en, voucher discount, cap, minimum order, validity, per-customer, sort order)
- Dialogs: the settings dialog's restaurant name, phone and address

Deliberately not on the shared shell, with the reason:

- Search and filter boxes (orders-history toolbar, role permission search, branch picker search, order-picker search): they narrow a list, they do not hold data that can be wrong.
- Selects with a fixed option list, checkboxes, radios, switches and file pickers: nothing to type.
- Branch working hours (a wheel picker that already flips "closes next day" itself) and the branch-hours rows in settings: the API's only rule is close after open, and the control cannot produce anything else.
- Settings delivery fee: held as a number in page state, so the string shell would rewrite a trailing dot as the user types; it keeps `min=0` and the server's refusal, and the same fee is on the shared shell in the branches card.
- Settings minimum order and prep time, InstaPay handle and wallet list: disabled inputs, so there is nothing to validate.
- The password fields in Settings and the login / set-password / invitation screens: they already validate live through `changePassword` / the portable `validation/Field`, with their own strength and mismatch messages.
- ReasonDialog: already has its own live validation, red border, `aria-invalid` and message tied to the field.

`greaterThan` and `lessThan` are in the shared spec for the values the API wants strictly above or below a number (an offer price over zero, a daily percentage under 100).

## Pending, with the rule each field gets

### pages/MenuItemsPage
| Field (id) | Holds | Rule |
| --- | --- | --- |
| item-name-ar | item name, Arabic | arabicText, required, max 200 |
| item-name-en | item name, English | latinText, required, max 200 |
| item-desc-ar | description, Arabic | arabicText, max 1000 |
| item-desc-en | description, English | latinText, max 1000 |
| item-price | base price | number, required, min 0 |
| item-image | image file | type/size from `OFFER_IMAGE_TYPES`, `OFFER_IMAGE_MAX_BYTES` |
| addon name-ar / name-en / price (per row) | item add-ons | arabicText / latinText required max 200, price number min 0 |
| size name-ar / name-en / price (per row) | item sizes | arabicText / latinText required max 200, price number min 0 |
| size default (radio) | one default | not a text rule; the API allows one |

### pages/MenuPage, pages/MenuPage branch scope
No free-text inputs; category and item screens above carry the fields.

### pages/OffersPage
| Field (id) | Holds | Rule |
| --- | --- | --- |
| offer-title-ar | offer title, Arabic | arabicText, required, max 200 |
| offer-title-en | offer title, English | latinText, required, max 200 |
| offer-desc-ar / -en | description | arabicText / latinText, max 1000 |
| offer-price | offer price | number, required, min > 0 (API `> 0`) |
| offer-starts / offer-ends | offer window | required; ends after starts (API `end > start`) |
| offer row quantity | units per item | integer, required, min 1 |
| offer-image | image file | `OFFER_IMAGE_TYPES`, `OFFER_IMAGE_MAX_BYTES` |

### pages/DailyOffersPage
| Field (id) | Holds | Rule |
| --- | --- | --- |
| daily-title-ar / -en | daily offer title | arabicText / latinText, required, max 200 |
| daily-desc-ar / -en | description | arabicText / latinText, max 1000 |
| daily-from / daily-to | daily time window | required `HH:MM`; must differ; (API: start != end) |
| daily-starts / daily-ends | campaign window | required; ends after starts |
| daily-value | discount | percent: number, required, 0-100 exclusive for Percentage (API `>0 && <100`) |
| row override price | per-item price | number, min > 0 when set (API `> 0`) |

### pages/CouponsPage
| Field (id) | Holds | Rule |
| --- | --- | --- |
| coupon-code | coupon code | code `/^[A-Za-z0-9_-]{3,32}$/`, required (API exact) |
| coupon-title-ar / -en | coupon title | arabicText / latinText, required, max 200 |
| coupon-value | discount | percent 0-100 when Percentage (API `>0`, `<=100`), else number > 0 |
| coupon-max | max discount | number, min > 0 when set |
| coupon-min | minimum order | number, min 0 |
| coupon-uses / coupon-uses-customer | use limits | integer, min 1 when set |
| coupon-starts / coupon-ends | window | required; ends after starts (API `end > start`) |

### pages/BranchesPage
| Field (id) | Holds | Rule |
| --- | --- | --- |
| branch-name-ar / -en | branch name | arabicText / latinText, required, max 200 |
| branch-address | address | text, required (API requires non-empty) |
| branch-phone | branch phone | phone, optional |
| branch-lat / branch-lon | coordinates | number, required, -90..90 / -180..180 (API) |
| branch-sort | sort order | integer, required, min 0 |
| delivery-base / delivery-km | delivery fees | number, required, min 0 |
| delivery-radius | max radius km | number, required, > 0 and <= 9999.99 (API) |
| working-hour from/to per day | opening hours | time; close after open unless `closesNextDay` (API) |

### pages/RolesPage
| Field (id) | Holds | Rule |
| --- | --- | --- |
| role-name | role name | text, required, max 100 (API) |
| role-description | description | text, max 500 (API) |

### pages/SettingsPage
| Field (id) | Holds | Rule |
| --- | --- | --- |
| settings-name | restaurant name | text, required, max 200 |
| settings-phone | restaurant phone | phone, optional |
| settings-address | address | text, required |
| settings-delivery / settings-minimum | fees | number, required, min 0 |
| settings-prep | prep time | integer, required, min 0 |
| settings-weekdays-from/-to, settings-friday-from/-to | opening hours | time; close after open |
| settings-instapay | InstaPay handle | text, required when the method is on |
| settings-wallets | wallet numbers | text, max per line |
| settings-current/new/confirm-password | password change | required, strength via `changePassword`, confirm matches |

### pages/LoyaltyPage (the largest surface)
| Field (id) | Holds | Rule |
| --- | --- | --- |
| loy-name-ar / -en | program name | arabicText / latinText, required, max 200 (API) |
| loy-value | currency value per point | number, required, min 0 |
| loy-min | min points to redeem | integer, required, min 1 |
| loy-max | max discount % | percent, required, > 0 and <= 100 (API) |
| loy-expiry | inactivity days | integer, min 1, max 3650 |
| loy-ppb / loy-block | points per currency block | integer min 1 / number min 0 |
| loy-ppo | points per order | integer, min 0 |
| loy-nth / loy-nth-bonus | nth-order milestone | integer min 2 / integer min 0 |
| loy-signup / loy-referral | bonus points | integer, min 0 |
| pr-min / pr-max / pr-points (per range) | price ranges | number min 0; max after min; points integer min 0 |
| tier-code (per tier) | tier code | code, required, max 40 (API) |
| tier-name-ar / -en (per tier) | tier name | arabicText required max 100 / latinText max 100 |
| tier-min / tier-mult (per tier) | threshold, multiplier | integer min 0 / number min 1 |
| streak-window / streak-grace | streak days | integer, min 1 |
| ms-orders / ms-badge-ar / ms-badge-en / ms-mult / ms-bonus (per milestone) | milestones | integer min 1 / arabicText required max 60 / latinText max 60 / number min 1 / integer min 0 |
| sim-sub / sim-disc / sim-orders / sim-mult | simulator | number min 0 / number min 0 / integer min 1 / number min 1 |
| rw-cost | reward cost | integer, required, min 1 |
| rw-title-ar / -en | reward title | arabicText / latinText, required, max 200 |
| rw-desc-ar / -en | reward description | arabicText / latinText, max 500 |
| rw-discount | voucher discount | percent when percentage voucher (API `>0`, `<=100`), else number > 0 |
| rw-cap / rw-min | caps | number, min 0 when set |
| rw-validity | validity days | integer, min 1, max 3650 |
| rw-per | max per customer | integer, min 1 |
| rw-sort | sort order | integer, min 0 |
| rw-image | reward image | `LOYALTY_IMAGE_TYPES`, `LOYALTY_IMAGE_MAX_BYTES` |

### Components with inputs
| File | Field | Rule |
| --- | --- | --- |
| components/Dialogs.tsx | confirm/quantity text inputs | text or integer, required when the dialog needs a value |
| components/ReasonDialog.tsx | rejection reason | text, required, max 500 |
| components/OrdersHistoryTable.tsx | history filters (search, dates, selects) | search max 200 (API); date range end after start |
| branches/BranchSelector.tsx | branch search / picker | search max 200; select required |
| components/Login.tsx, SetPassword.tsx, AcceptInvitation.tsx | email, password, token | already on the portable `validation/Field` with live errors |

## What "done" means here

`ValidatedField` judges the value on every keystroke, strictly: a Latin letter
in an Arabic name, a phone that cannot be Egyptian, a price that is not a number
and an email without an @ are flagged the moment they are typed, and the message
replaces itself as the value improves. The only thing held back is the required
error on a field that is still empty and has never been touched, so a fresh form
does not open covered in red. The message names the field, says what is wrong and
what to type instead; the input gets `aria-invalid` and a red border; the message
is tied with `aria-describedby` and lives in a polite live region. Nothing
reformats what is typed. The same rules are used by `invalidFields(...)`
in the save handler, so a save can never refuse something the form has not
already flagged, and the server's own errors still surface as before.

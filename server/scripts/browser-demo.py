"""Drive only a fresh local two-office lab with synthetic records."""
from playwright.sync_api import sync_playwright
import os, re, secrets, pathlib
directory = pathlib.Path(os.environ['DEMO_OUTPUT'])
directory.mkdir(exist_ok=True)
pw = 'DemoAa19'+secrets.token_hex(10)
receipts = []
errors = []
def click(page, label):
    page.get_by_role('button', name=re.compile(label, re.I)).first.click()
def capture(response):
    tx = response.headers.get('x-fabric-tx-id')
    if tx and response.ok:
        receipts.append(tx)
        print(response.status, response.url.split('/api/')[-1], tx, flush=True)
def account(role):
    page = browser.new_page(viewport={'width':1440,'height':900})
    page.on('response',capture)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(90000)
    page.goto('http://127.0.0.1:5173/')
    if role != 'reviewer':
        click(page,'Create a new account')
        page.locator('[autocomplete=name]').fill(role.title())
        page.locator('form select').select_option(role)
    page.locator('[name=email]').fill(role+'@example.org')
    page.locator('[name=password]').fill(pw if role!='reviewer' else os.environ['DEMO_REVIEW_PASSWORD'])
    click(page,'Sign in securely' if role=='reviewer' else '^Create account')
    page.locator('nav').wait_for()
    print("Account ready",role,flush=True)
    return page
def navigate(page,name):
    page.reload()
    click(page,name)
    page.wait_for_load_state('networkidle')
def photo(page,step):
    page.wait_for_load_state('networkidle')
    page.screenshot(path=directory/f'{step:02}.png')
with sync_playwright() as engine:
    browser=engine.chromium.launch(timeout=90000, executable_path=os.getenv('DEMO_CHROMIUM') or None)
    owner,buyer,reviewer=[account(role) for role in ('owner','buyer','reviewer')]
    key='WB-19-19'
    navigate(owner,'Properties')
    click(owner,'Register property')
    owner.locator('form select').first.select_option('WB')
    district=owner.locator('form select').nth(1)
    opt=district.locator('option').filter(has_text=re.compile('kolkata',re.I)).first
    district.select_option(opt.get_attribute('value'))
    for label,value in [('Parcel / Survey',key),('Property description','Garden plot '+key),('Self-reported location','Demo Lane, Kolkata, West Bengal'),('Area in sq m','150')]:
        owner.get_by_label(label).fill(value)
    owner.locator('input[type=file]').set_input_files({'name':'record.txt','mimeType':'text/plain','buffer':b'Parcel: WB-19-19 Owner: Owner Area: 150 sqm'})
    photo(owner,1)
    with owner.expect_response('**/api/properties') as res:
        click(owner,'Submit claim')
    assert res.value.ok
    photo(owner,2)
    navigate(reviewer,'Properties')
    reviewer.locator('tr').filter(has_text=key).first.get_by_role('button').click()
    photo(reviewer,3)
    with reviewer.expect_response('**/review') as res:
        click(reviewer,'Approve property')
    assert res.value.ok
    photo(reviewer,4)
    navigate(owner,'Transfers')
    click(owner,'Propose transfer')
    sel=owner.locator('form select').first
    sel.select_option(sel.locator('option').filter(has_text=key).first.get_attribute('value'))
    owner.get_by_label('Registered buyer email').fill('buyer@example.org')
    with owner.expect_response('**/api/transfers') as res:
        click(owner,'Send to buyer')
    assert res.value.ok
    photo(owner,5)
    navigate(buyer,'Transfers')
    with buyer.expect_response('**/accept') as res:
        click(buyer,'Accept')
    assert res.value.ok
    photo(buyer,6)
    navigate(reviewer,'Transfers')
    with reviewer.expect_response('**/finalize') as res:
        click(reviewer,'Validate & finalize')
    assert res.value.ok
    photo(reviewer,7)
    navigate(buyer,'Properties')
    row=buyer.locator('tr').filter(has_text=key).first
    row.wait_for()
    photo(buyer,8)
    row.get_by_role('button').click()
    photo(buyer,9)
    assert len(set(receipts)) == 5, receipts
    assert not errors, errors
    print('PASS • two new accounts, buyer parcel visible and five distinct receipts')
    browser.close()

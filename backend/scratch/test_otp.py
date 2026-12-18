import requests

# 1. Login
res = requests.post('http://127.0.0.1:5000/api/auth/login', json={
    'email_or_phone': 'superadmin@trivon.com',
    'password': 'admin'
})
print("Login:", res.status_code, res.json())
token = res.json()['data']['access_token']

# 2. Send OTP
res2 = requests.post('http://127.0.0.1:5000/api/superadmin/owners/send-otp', json={
    'email': 'testowner123@trivon.com'
}, headers={'Authorization': f'Bearer {token}'})
print("Send OTP:", res2.status_code, res2.text)

# 3. Verify OTP
res3 = requests.post('http://127.0.0.1:5000/api/superadmin/owners/verify-otp', json={
    'email': 'testowner123@trivon.com',
    'otp': '123456'
}, headers={'Authorization': f'Bearer {token}'})
print("Verify OTP:", res3.status_code, res3.text)

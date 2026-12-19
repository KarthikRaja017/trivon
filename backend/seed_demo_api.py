import json, urllib.request, urllib.error, sys
BASE="https://trivon-api.onrender.com/api"
PW="TrivonDemo@2026"
def call(method,path,body=None,token=None):
    req=urllib.request.Request(BASE+path,method=method,data=json.dumps(body).encode() if body is not None else None,headers={"Content-Type":"application/json",**( {"Authorization":"Bearer "+token} if token else {})})
    try:
        with urllib.request.urlopen(req,timeout=120) as r: return r.status,json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        try: return e.code,json.loads(e.read() or b"{}")
        except: return e.code,{}
def data(x): return x.get("data",x)
# login or register owner
s,r=call("POST","/auth/login",{"email_or_phone":"owner.demo@trivon.in","password":PW})
if s!=200:
    s,r=call("POST","/auth/register",{"name":"Demo Owner","email":"owner.demo@trivon.in","phone":"9000000091","password":PW,"role":"owner","pg_name":"Sunrise PG (Demo)","pg_address":"14 Demo Street, T. Nagar","pg_city":"Chennai","pg_pincode":"600017","pg_total_floors":3,"pg_total_rooms":0,"pg_total_beds":0,"pg_amenities":["WiFi","Food","AC","Laundry","CCTV"]})
    print("register",s,r.get("message"))
    assert s in (200,201),r
tok=data(r)["access_token"]; user=data(r)["user"]; pg_id=user.get("pg_id")
print("owner pg",pg_id)
H=tok
# rooms
s,r=call("GET",f"/rooms/{pg_id}",token=H); rooms=data(r) if s==200 else []
print("rooms existing",len(rooms))
specs=[("101",1,"double",2,8500),("102",1,"triple",3,6500),("103",1,"single",1,12000),("201",2,"double",2,9000),("202",2,"triple",3,6800),("203",2,"double",2,8800),("301",3,"dormitory",4,5500),("302",3,"single",1,12500)]
have={x["room_number"]:x for x in rooms}
for num,fl,typ,beds,rent in specs:
    if num not in have:
        s,r=call("POST",f"/rooms/{pg_id}",{"room_number":num,"floor":fl,"room_type":typ,"total_beds":beds,"monthly_rent":rent,"amenities":["WiFi","Cot","Cupboard"]},H)
        print("room",num,s); have[num]=data(r)
rooms=have
# staff
s,r=call("GET","/staff",token=H); staff=data(r); staff=staff if isinstance(staff,list) else staff.get("staff",[])
print("staff existing",len(staff) if isinstance(staff,list) else staff)
staff_specs=[("Demo Staff","staff@demo.trivon.in","9000000002","Manager",28000,"2026-08-03"),("Ravi Cook","cook@demo.trivon.in","9000000012","Cook",18000,"2026-07-15"),("Meena Cleaner","cleaner@demo.trivon.in","9000000013","Housekeeping",14000,"2026-09-01"),("Arun Security","security@demo.trivon.in","9000000014","Security Guard",16000,"2026-08-20"),("Divya Warden","warden@demo.trivon.in","9000000015","Warden",24000,"2026-06-10")]
staff_ids=[]
existing_phones={x.get("phone"):x for x in staff} if isinstance(staff,list) else {}
for name,email,phone,title,sal,joined in staff_specs:
    if phone in existing_phones: staff_ids.append(existing_phones[phone]["id"]); continue
    s,r=call("POST","/staff",{"name":name,"email":email,"phone":phone,"role_title":title,"salary":sal,"joining_date":joined,"create_user_account":True},H)
    print("staff",name,s,r.get("message")); 
    if s in (200,201): staff_ids.append(data(r)["id"])
# salary payments Oct/Nov
for sid,(name,email,phone,title,sal,joined) in zip(staff_ids,staff_specs):
    for month,dt in [(10,"2026-10-31"),(11,"2026-11-30")]:
        s,r=call("POST",f"/staff/{sid}/salary",{"month":month,"year":2026,"amount":sal,"payment_date":dt,"payment_method":"bank_transfer"},H)
        print("salary",name,month,s)
# residents
s,r=call("GET","/residents",token=H); res=data(r); res_list=res if isinstance(res,list) else res.get("residents",res.get("items",[]))
print("residents existing",len(res_list) if isinstance(res_list,list) else res)
names=["Aarav Sharma","Diya Patel","Kavin Raj","Priya Nair","Rohan Mehta","Sneha Reddy","Vikram Singh","Ananya Iyer","Arjun Kumar","Meera Joshi","Nikhil Verma","Kavitha Mani","Rahul Das","Ishita Rao","Surya Prakash"]
bed_plan=[("101","A"),("101","B"),("102","A"),("102","B"),("102","C"),("103","A"),("201","A"),("201","B"),("202","A"),("202","B"),("203","A"),("301","A"),("301","B"),("301","C"),("302","A")]
checkins=["2026-09-28","2026-10-02","2026-10-05","2026-09-20","2026-10-10","2026-10-15","2026-09-25","2026-10-18","2026-10-22","2026-11-01","2026-11-05","2026-10-08","2026-11-12","2026-11-20","2026-12-01"]
existing_emails={}
if isinstance(res_list,list):
    for x in res_list: existing_emails[x.get("email")]=x
residents=[]
for i,(name,(room_no,bed)) in enumerate(zip(names,bed_plan)):
    email="resident@demo.trivon.in" if i==0 else f"resident{i+1}@demo.trivon.in"
    if email in existing_emails:
        residents.append(existing_emails[email]); continue
    room=rooms[room_no]
    body={"name":"Demo Resident" if i==0 else name,"email":email,"phone":f"90000001{i:02d}","purpose_of_stay":["Work","Studies","Internship"][i%3],"company_or_college":["Demo IT Park","Sample University","Example Labs"][i%3],"city_of_origin":["Madurai","Coimbatore","Salem","Trichy"][i%4],"state_of_origin":"Tamil Nadu","permanent_address":f"{i+3} Sample Nagar","id_proof_type":"Aadhaar","id_proof_number":f"DEMO-{1000+i}","emergency_contact_name":f"Parent of {name.split()[0]}","emergency_contact_phone":f"90000002{i:02d}","emergency_contact_relation":"Family","room_id":room["id"],"bed_number":bed,"check_in_date":checkins[i],"security_deposit":room["monthly_rent"]*2,"rent_due_date":5,"monthly_rent":room["monthly_rent"],"meal_opted":True,"breakfast_opted":True,"lunch_opted":i%3!=0,"dinner_opted":True,"documents":[{"document_type":"id_proof","file_name":f"aadhaar-demo-{i}.pdf","file_size":204800,"mime_type":"application/pdf"}]}
    s,r=call("POST","/residents",body,H); print("resident",email,s,r.get("message"))
    if s in (200,201): residents.append(data(r))
print("residents total",len(residents))
# invoices+payments Oct Nov Dec (skip if invoices exist)
s,r=call("GET","/financials/invoices",token=H); inv=data(r); inv_list=inv if isinstance(inv,list) else inv.get("invoices",inv.get("items",[]))
print("invoices existing",len(inv_list) if isinstance(inv_list,list) else inv)
if isinstance(inv_list,list) and len(inv_list)<10:
    for idx,prof in enumerate(residents):
        rid=prof.get("id") or prof.get("profile_id")
        rent=prof.get("monthly_rent") or rooms[bed_plan[idx][0]]["monthly_rent"]
        for month,due,paydate,ratio in [(10,"2026-10-05","2026-10-04",1.0),(11,"2026-11-05","2026-11-05",1.0 if idx%5 else 0.5),(12,"2026-12-05","2026-12-06",[1,1,0,0.4,0,0][idx%6])]:
            if checkins[idx] > due and month==10 and checkins[idx]>"2026-10-15": continue
            other=[0,0,420,650,900][idx%5] if month==12 else 0
            s,r=call("POST","/financials/invoices",{"resident_id":rid,"billing_month":month,"billing_year":2026,"rent_amount":rent,"meal_amount":3500,"other_charges":other,"due_date":due,"notes":"Demo billing"},H)
            if s not in (200,201): print("invoice fail",idx,month,s,r); continue
            invoice=data(r); iid=invoice["id"]; total=invoice["total_amount"]
            call("POST",f"/financials/invoices/{iid}/send",{},H)
            if ratio:
                s2,r2=call("POST","/financials/payments",{"invoice_id":iid,"amount_paid":round(total*ratio,2),"payment_date":paydate,"payment_method":["upi","upi","cash","bank_transfer"][idx%4],"transaction_reference":f"DEMO-TXN-{month}-{idx+1}"},H)
                print("payment",idx,month,s2)
# expenses
s,r=call("GET","/financials/expenses",token=H); exp=data(r); exp_list=exp if isinstance(exp,list) else exp.get("expenses",exp.get("items",[]))
print("expenses existing",len(exp_list) if isinstance(exp_list,list) else exp)
if isinstance(exp_list,list) and len(exp_list)<5:
    for month in (10,11,12):
        for cat,desc,amt,day in [("grocery","Monthly grocery purchase",68500,8),("electricity","EB bill",21400,12),("water","Water tanker",6000,15),("internet","Broadband",1499,3),("cleaning","Cleaning supplies",3200,6),("maintenance","Plumbing repair",4500,18),("staff_salary","Staff salaries",100000,28 if month!=12 else 19)]:
            if month==12 and day>19: continue
            s,r=call("POST","/financials/expenses",{"category":cat,"description":desc+" (demo)","amount":amt,"expense_date":f"2026-{month:02d}-{day:02d}","payment_method":"bank_transfer","vendor_name":"Demo Vendor"},H)
            print("expense",month,cat,s)
# meals: plan, resident plans, menu, tokens last 14 days + today
print("mealplan",call("GET","/food/meal-plan",token=H)[0])
print("residentplans",call("GET","/food/resident-plans",token=H)[0])
menu=[("Idli, sambar","Rice, dal, poriyal","Chapati, kurma"),("Pongal, chutney","Lemon rice, appalam","Dosa, sambar"),("Poha, tea","Rice, rasam, kootu","Parotta, salna"),("Upma, kesari","Veg biryani, raita","Idiyappam, stew"),("Dosa, chutney","Rice, sambar, fry","Chapati, dal fry"),("Puri, masala","Curd rice, pickle","Noodles, manchurian"),("Special breakfast","Meals, sweet","Biryani night")]
for dow,(b,l,d) in enumerate(menu):
    print("menu",dow,call("POST","/food/menu",{"day_of_week":dow,"breakfast_items":b,"lunch_items":l,"dinner_items":d},H)[0])
for day in range(6,20):
    for meal in ("breakfast","lunch","dinner"):
        s,r=call("POST","/food/tokens/generate",{"date":f"2026-12-{day:02d}","meal_type":meal},H)
    print("tokens 2026-12",day,s,data(r))
# maintenance/complaints
s,r=call("GET","/maintenance/requests",token=H); maint=data(r); mlist=maint if isinstance(maint,list) else maint.get("requests",maint.get("items",[]))
print("maintenance existing",len(mlist) if isinstance(mlist,list) else maint)
if isinstance(mlist,list) and len(mlist)<3:
    tickets=[("Water leakage in bathroom","plumbing","high"),("Fan not working","electrical","medium"),("WiFi very slow on 2nd floor","internet","medium"),("AC cooling issue","ac","high"),("Broken cupboard handle","carpentry","low"),("Geyser not heating","electrical","high"),("Drain blockage","plumbing","urgent"),("Tube light flickering","electrical","low"),("Door lock jammed","carpentry","medium"),("Water pressure low","plumbing","medium")]
    for title,cat,prio in tickets:
        s,r=call("POST","/maintenance/requests",{"category":cat,"title":title,"description":title+" — reported by resident (demo).","priority":prio},H)
        print("ticket",title,s)
# notices
s,r=call("GET","/resident-experience/notices",token=H); notices=data(r); nlist=notices if isinstance(notices,list) else notices.get("notices",[])
print("notices existing",len(nlist) if isinstance(nlist,list) else notices)
if isinstance(nlist,list) and len(nlist)<3:
    for title,body,cat,pinned in [("Water tank cleaning on Sunday","Water supply will pause 10 AM-12 PM on Sunday for tank cleaning. (demo)","maintenance",True),("Rent due date reminder","Please pay rent by the 5th to avoid late fee. (demo)","billing",False),("Sunday special menu voting open","Vote for Sunday special in Community tab. (demo)","food",False),("Diwali celebration at PG","Dinner and sweets in dining hall. (demo)","general",False)]:
        print("notice",title,call("POST","/resident-experience/notices",{"title":title,"body":body,"category":cat,"pinned":pinned},H)[0])
print("DONE")

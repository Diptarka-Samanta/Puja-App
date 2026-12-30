/* Uploaded Puja artwork. Database values resolve only to allowlisted PNG assets. */
(function(root) {
  'use strict';
  const tiers = [
    {id:'a',name:'Starter',xp:0,color:'#ffd1a0',bg:'#772e33'},
    {id:'b',name:'Copper',xp:250,color:'#ffbe83',bg:'#3f241d'},
    {id:'g',name:'Gold',xp:500,color:'#ffe5a0',bg:'#503c16'},
    {id:'r',name:'Royal',xp:1000,color:'#a9f3f5',bg:'#173b4b'}
  ];
  // Source coordinates refer to the original uploaded PNGs (no renamed or duplicated artwork).
  const pngAvatars = [
    ["png:a:cat","Sacred Cat",0,"assets/avatars/designer_9_r1_c1.png","symbols"],
    ["png:b:trishul","Trishul",250,"assets/avatars/designer_9_r1_c2.png","symbols"],
    ["png:b:chakra","Sudarshan Chakra",250,"assets/avatars/designer_9_r1_c3.png","symbols"],
    ["png:b:gada","Gada (Mace)",250,"assets/avatars/designer_9_r1_c4.png","symbols"],
    ["png:b:bow","Dhanush (Bow)",250,"assets/avatars/designer_9_r1_c5.png","symbols"],
    ["png:b:sword","Khadga (Sword)",250,"assets/avatars/designer_9_r2_c1.png","symbols"],
    ["png:g:vajra","Vajra",500,"assets/avatars/designer_9_r2_c2.png","symbols"],
    ["png:g:parashu","Parashu (Axe)",500,"assets/avatars/designer_9_r2_c3.png","symbols"],
    ["png:b:spear","Shakti (Spear)",250,"assets/avatars/designer_9_r2_c4.png","symbols"],
    ["png:a:diya","Diya",0,"assets/avatars/designer_9_r2_c5.png","symbols"],
    ["png:a:lotus","Padma (Lotus)",0,"assets/avatars/designer_9_r3_c1.png","symbols"],
    ["png:a:shankha","Shankha",0,"assets/avatars/designer_9_r3_c2.png","symbols"],
    ["png:b:damaru","Damaru",250,"assets/avatars/designer_9_r3_c3.png","symbols"],
    ["png:b:veena","Veena",250,"assets/avatars/designer_9_r3_c4.png","symbols"],
    ["png:a:bell","Ghanta",0,"assets/avatars/designer_9_r3_c5.png","symbols"],
    ["png:b:kalash","Kalash",250,"assets/avatars/designer_9_r4_c1.png","symbols"],
    ["png:g:crown","Mukut",500,"assets/avatars/designer_9_r4_c2.png","symbols"],
    ["png:b:rudraksha","Rudraksha Mala",250,"assets/avatars/designer_9_r4_c3.png","symbols"],
    ["png:a:tulsi","Tulsi",0,"assets/avatars/designer_9_r4_c4.png","symbols"],
    ["png:b:temple","Mandir",250,"assets/avatars/designer_9_r4_c5.png","symbols"],
    ["png:b:ratha","Ratha",250,"assets/avatars/designer_9_r5_c1.png","symbols"],
    ["png:a:dhak","Dhak",0,"assets/avatars/designer_9_r5_c2.png","symbols"],
    ["png:a:alpana","Alpona",0,"assets/avatars/designer_9_r5_c3.png","symbols"],
    ["png:b:dhunuchi","Dhunuchi",250,"assets/avatars/designer_9_r5_c4.png","symbols"],
    ["png:g:shankha_sound","Sounding Shankha",500,"assets/avatars/designer_9_r5_c5.png","symbols"],
    ["png:r:durga","Maa Durga",1000,"assets/avatars/designer_10_r1_c1.png","divine"],
    ["png:r:kali","Maa Kali",1000,"assets/avatars/designer_10_r1_c2.png","divine"],
    ["png:r:ganesha","Ganesha",1000,"assets/avatars/designer_10_r1_c3.png","divine"],
    ["png:r:shiva","Mahadev",1000,"assets/avatars/designer_10_r1_c4.png","divine"],
    ["png:r:krishna","Krishna",1000,"assets/avatars/designer_10_r1_c5.png","divine"],
    ["png:r:lakshmi","Maa Lakshmi",1000,"assets/avatars/designer_10_r2_c1.png","divine"],
    ["png:r:saraswati","Maa Saraswati",1000,"assets/avatars/designer_10_r2_c2.png","divine"],
    ["png:r:jagannath","Jagannath",1000,"assets/avatars/designer_10_r2_c3.png","divine"],
    ["png:g:hanuman","Hanuman",500,"assets/avatars/designer_10_r2_c4.png","divine"],
    ["png:r:rama","Shri Rama",1000,"assets/avatars/designer_10_r2_c5.png","divine"],
    ["png:r:radha","Radha",1000,"assets/avatars/designer_10_r3_c1.png","divine"],
    ["png:g:kartik","Kartik",500,"assets/avatars/designer_10_r3_c2.png","divine"],
    ["png:g:lion","Singha (Lion)",500,"assets/avatars/designer_10_r3_c3.png","divine"],
    ["png:g:tiger","Bagh (Tiger)",500,"assets/avatars/designer_10_r3_c4.png","divine"],
    ["png:b:owl","Pecha (Owl)",250,"assets/avatars/designer_10_r3_c5.png","divine"],
    ["png:a:peacock","Mayur (Peacock)",0,"assets/avatars/designer_10_r4_c1.png","divine"],
    ["png:a:mouse","Mushak (Mouse)",0,"assets/avatars/designer_10_r4_c2.png","divine"],
    ["png:g:nandi","Nandi",500,"assets/avatars/designer_10_r4_c3.png","divine"],
    ["png:g:swan","Hamsa (Swan)",500,"assets/avatars/designer_10_r4_c4.png","divine"],
    ["png:g:garuda","Garuda",500,"assets/avatars/designer_10_r4_c5.png","divine"],
    ["png:g:makara","Makara",500,"assets/avatars/designer_10_r5_c1.png","divine"],
    ["png:g:cobra","Naga (Cobra)",500,"assets/avatars/designer_10_r5_c2.png","divine"],
    ["png:g:elephant","Elephant",500,"assets/avatars/designer_10_r5_c3.png","divine"],
    ["png:g:horse","Horse",500,"assets/avatars/designer_10_r5_c4.png","divine"],
    ["png:b:dog","Dog",250,"assets/avatars/designer_10_r5_c5.png","divine"],
    ["png:a:ad3_01","Om (OHM)",0,"assets/avatars/ad3_r1_c1.png","bonus"],
    ["png:a:ad3_02","Trinetra (Divine Third Eye)",0,"assets/avatars/ad3_r1_c2.png","bonus"],
    ["png:a:ad3_03","Meditation (Dhyan)",0,"assets/avatars/ad3_r1_c3.png","bonus"],
    ["png:a:ad3_04","Airavata",0,"assets/avatars/ad3_r1_c4.png","bonus"],
    ["png:a:ad3_05","Kamadhenu",0,"assets/avatars/ad3_r1_c5.png","bonus"],
    ["png:b:ad3_06","Shuka (Sacred Parrot)",250,"assets/avatars/ad3_r2_c1.png","bonus"],
    ["png:b:ad3_07","Uchchaihshravas",250,"assets/avatars/ad3_r2_c2.png","bonus"],
    ["png:b:ad3_08","Supreme Admin",0,"assets/avatars/ad3_r2_c3.png","admin"],
    ["png:b:ad3_09","Special Helper / Co-Admin",250,"assets/avatars/ad3_r2_c4.png","helper"],
    ["png:b:ad3_10","Mesha (Aries)",250,"assets/avatars/ad3_r2_c5.png","bonus"],
    ["png:b:ad3_11","Vrishabha (Taurus)",250,"assets/avatars/ad3_r3_c1.png","bonus"],
    ["png:b:ad3_12","Mithuna (Gemini)",250,"assets/avatars/ad3_r3_c2.png","bonus"],
    ["png:g:ad3_13","Karka (Cancer)",500,"assets/avatars/ad3_r3_c3.png","bonus"],
    ["png:g:ad3_14","Simha (Leo)",500,"assets/avatars/ad3_r3_c4.png","bonus"],
    ["png:g:ad3_15","Kanya (Virgo)",500,"assets/avatars/ad3_r3_c5.png","bonus"],
    ["png:g:ad3_16","Tula (Libra)",500,"assets/avatars/ad3_r4_c1.png","bonus"],
    ["png:g:ad3_17","Vrishchika (Scorpio)",500,"assets/avatars/ad3_r4_c2.png","bonus"],
    ["png:g:ad3_18","Dhanu (Sagittarius)",500,"assets/avatars/ad3_r4_c3.png","bonus"],
    ["png:g:ad3_19","Makara (Capricorn)",500,"assets/avatars/ad3_r4_c4.png","bonus"],
    ["png:g:ad3_20","Kumbha (Aquarius)",500,"assets/avatars/ad3_r4_c5.png","bonus"],
    ["png:r:ad3_21","Meena (Pisces)",1000,"assets/avatars/ad3_r5_c1.png","bonus"],
    ["png:r:ad3_22","Sacred Tulsi",1000,"assets/avatars/ad3_r5_c2.png","bonus"],
    ["png:r:ad3_23","Surya Dev Symbol",1000,"assets/avatars/ad3_r5_c3.png","bonus"],
    ["png:r:ad3_24","Chandra Dev Symbol",1000,"assets/avatars/ad3_r5_c4.png","bonus"],
    ["png:r:ad3_25","Divine Protection",1000,"assets/avatars/ad3_r5_c5.png","bonus"]
  ].map(([id,name,xp,src,collection])=>({id,name,xp,src,collection,tier:tiers.find(t=>t.xp===xp).name}));
  const frames = [
    ["bronze","Bronze",0,"assets/frames/designer_8_r1_c1.png"],
    ["silver","Silver",250,"assets/frames/designer_8_r1_c2.png"],
    ["gold","Gold",500,"assets/frames/designer_8_r1_c3.png"],
    ["emerald","Emerald",1000,"assets/frames/designer_8_r2_c1.png"],
    ["amethyst","Amethyst",2500,"assets/frames/designer_8_r2_c2.png"],
    ["diamond","Diamond",5000,"assets/frames/designer_8_r2_c3.png"]
  ].map(([id,name,xp,src])=>({id,name,xp,src}));
  const pngMarkers = [
    ["png_pandal_art","Festival Art Installation","theme_pandal","culture","assets/markers/designer_11_r1_c1.png",false],
    ["png_music_event","Music Stage","music_stage","culture","assets/markers/designer_11_r1_c2.png",false],
    ["png_photo_spot","Photo Spot","photo_point","culture","assets/markers/designer_11_r1_c3.png",false],
    ["png_art_gallery","Art Gallery","exhibition","culture","assets/markers/designer_11_r1_c4.png",false],
    ["png_dhak_performance","Dhak Performance","dhak_stage","culture","assets/markers/designer_11_r1_c5.png",false],
    ["png_immersion","Visarjan Ghat","immersion_ghat","culture","assets/markers/designer_11_r2_c1.png",false],
    ["png_featured_place","Featured Place","featured_place","culture","assets/markers/designer_11_r2_c2.png",false],
    ["png_volunteer_desk","Volunteer Desk","temporary_camp","facilities","assets/markers/designer_11_r2_c3.png",false],
    ["png_handicraft_fair","Handicraft Fair","handicraft_fair","culture","assets/markers/designer_11_r2_c4.png",false],
    ["png_kids_zone","Kids Zone","kids_zone","culture","assets/markers/designer_11_r2_c5.png",false],
    ["png_food_court","Food Court","food_court","food","assets/markers/designer_11_r3_c1.png",false],
    ["png_juice_stall","Juice Stall","juice_stall","food","assets/markers/designer_11_r3_c2.png",false],
    ["png_recycling","Recycling Point","recycling","facilities","assets/markers/designer_11_r3_c3.png",false],
    ["png_security_check","Security Check","security_check","facilities","assets/markers/designer_11_r3_c4.png",false],
    ["png_cctv","CCTV Point","cctv","facilities","assets/markers/designer_11_r3_c5.png",false],
    ["png_wifi","Wi-Fi Hotspot","wifi","facilities","assets/markers/designer_11_r4_c1.png",false],
    ["png_accessibility_help","Accessibility Help Desk","accessibility_help","facilities","assets/markers/designer_11_r4_c2.png",false],
    ["png_donation","Donation Box","donation","facilities","assets/markers/designer_11_r4_c3.png",false],
    ["png_media_zone","Media Zone","media_zone","culture","assets/markers/designer_11_r4_c4.png",false],
    ["png_emergency_alert","Emergency Alert Point","emergency_alert","health","assets/markers/designer_11_r4_c5.png",false],
    ["png_generator","Generator / Power Point","generator","facilities","assets/markers/designer_11_r5_c1.png",false],
    ["png_rain_shelter","Rain Shelter","rain_shelter","facilities","assets/markers/designer_11_r5_c2.png",false],
    ["png_bicycle_parking","Bicycle Parking","bicycle_parking","travel","assets/markers/designer_11_r5_c3.png",false],
    ["png_accessible_entry","Accessible Entry","accessible_entry","facilities","assets/markers/designer_11_r5_c4.png",false],
    ["png_eco_zone","Eco Zone","eco_zone","culture","assets/markers/designer_11_r5_c5.png",false],
    ["png_fire_service","Fire Service","fire_station","facilities","assets/markers/designer_12_r1_c1.png",false],
    ["png_lost_found","Lost & Found","lost_found","facilities","assets/markers/designer_12_r1_c2.png",false],
    ["png_information","Information Desk","helpdesk","facilities","assets/markers/designer_12_r1_c3.png",false],
    ["png_toilet","Public Toilet","toilet","facilities","assets/markers/designer_12_r1_c4.png",false],
    ["png_atm","ATM / Cash Point","atm","facilities","assets/markers/designer_12_r1_c5.png",false],
    ["png_rest_area","Rest Area","rest_area","facilities","assets/markers/designer_12_r2_c1.png",false],
    ["png_phone_charging","Phone Charging","charging","facilities","assets/markers/designer_12_r2_c2.png",false],
    ["png_entrance","Entrance","entry_gate","facilities","assets/markers/designer_12_r2_c3.png",false],
    ["png_exit","Exit","exit_gate","facilities","assets/markers/designer_12_r2_c4.png",false],
    ["png_queue","Queue Point","queue_point","facilities","assets/markers/designer_12_r2_c5.png",false],
    ["png_ticket_counter","Ticket Counter","ticket_counter","facilities","assets/markers/designer_12_r3_c1.png",false],
    ["png_hotel","Hotel / Guest House","hotel","facilities","assets/markers/designer_12_r3_c2.png",false],
    ["png_help_camp","Help Camp","help_camp","facilities","assets/markers/designer_12_r3_c3.png",false],
    ["png_petrol_pump","Petrol Pump","petrol","travel","assets/markers/designer_12_r3_c4.png",false],
    ["png_car_parking","Car Parking","parking","travel","assets/markers/designer_12_r3_c5.png",false],
    ["png_bike_parking","Motorbike Parking","bike_parking","travel","assets/markers/designer_12_r4_c1.png",false],
    ["png_bus_stop","Bus Stop","bus_stop","travel","assets/markers/designer_12_r4_c2.png",false],
    ["png_railway_station","Railway Station","rail_station","travel","assets/markers/designer_12_r4_c3.png",false],
    ["png_auto_stand","Auto / Taxi Stand","taxi","travel","assets/markers/designer_12_r4_c4.png",false],
    ["png_metro_station","Metro Station","metro","travel","assets/markers/designer_12_r4_c5.png",false],
    ["png_ferry","Ferry Ghat","ferry","travel","assets/markers/designer_12_r5_c1.png",false],
    ["png_bridge","Bridge","bridge","travel","assets/markers/designer_12_r5_c2.png",false],
    ["png_fair","Mela / Fair","mela","culture","assets/markers/designer_12_r5_c3.png",false],
    ["png_cultural_stage","Cultural Stage","activity","culture","assets/markers/designer_12_r5_c4.png",false],
    ["png_park","Park / Garden","park","culture","assets/markers/designer_12_r5_c5.png",false],
    ["png_scripture_alt","Sacred Scripture / Reading · Alternate artwork","scripture","temple","assets/markers/designer_13_r1_c1.png",true],
    ["png_hindu_temple_alt","Hindu Temple · Alternate artwork","temple","temple","assets/markers/designer_13_r1_c2.png",true],
    ["png_shiva_temple_alt","Shiva Temple · Alternate artwork","temple_shiva","temple","assets/markers/designer_13_r1_c3.png",true],
    ["png_kali_temple_alt","Kali Temple · Alternate artwork","temple_kali","temple","assets/markers/designer_13_r1_c4.png",true],
    ["png_durga_temple_alt","Durga Temple · Alternate artwork","temple_durga","temple","assets/markers/designer_13_r1_c5.png",true],
    ["png_krishna_temple_alt","Krishna Temple · Alternate artwork","temple_krishna","temple","assets/markers/designer_13_r2_c1.png",true],
    ["png_ganesh_temple_alt","Ganesh Temple · Alternate artwork","temple_ganesh","temple","assets/markers/designer_13_r2_c2.png",true],
    ["png_hanuman_temple_alt","Hanuman Temple · Alternate artwork","temple_hanuman","temple","assets/markers/designer_13_r2_c3.png",true],
    ["png_jain_temple_alt","Jain Temple · Alternate artwork","temple_jain","temple","assets/markers/designer_13_r2_c4.png",true],
    ["png_buddhist_stupa_alt","Buddhist Stupa · Alternate artwork","temple_buddhist","temple","assets/markers/designer_13_r2_c5.png",true],
    ["png_jagannath_temple_alt","Jagannath Temple · Alternate artwork","temple_jagannath","temple","assets/markers/designer_13_r3_c1.png",true],
    ["png_ram_temple_alt","Ram Temple · Alternate artwork","temple_ram","temple","assets/markers/designer_13_r3_c2.png",true],
    ["png_lakshmi_temple_alt","Lakshmi Temple · Alternate artwork","temple_lakshmi","temple","assets/markers/designer_13_r3_c3.png",true],
    ["png_heritage_site_alt","Heritage Shrine · Alternate artwork","temple_heritage","temple","assets/markers/designer_13_r3_c4.png",true],
    ["png_meditation_center_alt","Meditation Centre / Ashram · Alternate artwork","ashram","temple","assets/markers/designer_13_r3_c5.png",true],
    ["png_bengali_restaurant_alt","Bengali Restaurant · Alternate artwork","food","food","assets/markers/designer_13_r4_c1.png",true],
    ["png_food_stall_alt","Food Stall · Alternate artwork","streetfood","food","assets/markers/designer_13_r4_c2.png",true],
    ["png_ice_cream_alt","Ice Cream Shop · Alternate artwork","icecream","food","assets/markers/designer_13_r4_c3.png",true],
    ["png_tea_shop_alt","Tea / Coffee Shop · Alternate artwork","cafe","food","assets/markers/designer_13_r4_c4.png",true],
    ["png_sweet_shop_alt","Sweet Shop · Alternate artwork","sweetshop","food","assets/markers/designer_13_r4_c5.png",true],
    ["png_bakery_alt","Bakery · Alternate artwork","bakery","food","assets/markers/designer_13_r5_c1.png",true],
    ["png_fast_food_alt","Fast Food Outlet · Alternate artwork","fastfood","food","assets/markers/designer_13_r5_c2.png",true],
    ["png_bhog_alt","Bhog / Prasad · Alternate artwork","bhog","food","assets/markers/designer_13_r5_c3.png",true],
    ["png_restaurant_alt","Restaurant · Alternate artwork","restaurant","food","assets/markers/designer_13_r5_c4.png",true],
    ["png_grocery_alt","Grocery Shop · Alternate artwork","grocery","shop","assets/markers/designer_13_r5_c5.png",true],
    ["png_scripture","Sacred Scripture / Reading","scripture","temple","assets/markers/designer_14_r1_c1.png",false],
    ["png_hindu_temple","Hindu Temple","temple","temple","assets/markers/designer_14_r1_c2.png",false],
    ["png_shiva_temple","Shiva Temple","temple_shiva","temple","assets/markers/designer_14_r1_c3.png",false],
    ["png_kali_temple","Kali Temple","temple_kali","temple","assets/markers/designer_14_r1_c4.png",false],
    ["png_durga_temple","Durga Temple","temple_durga","temple","assets/markers/designer_14_r1_c5.png",false],
    ["png_krishna_temple","Krishna Temple","temple_krishna","temple","assets/markers/designer_14_r2_c1.png",false],
    ["png_ganesh_temple","Ganesh Temple","temple_ganesh","temple","assets/markers/designer_14_r2_c2.png",false],
    ["png_hanuman_temple","Hanuman Temple","temple_hanuman","temple","assets/markers/designer_14_r2_c3.png",false],
    ["png_jain_temple","Jain Temple","temple_jain","temple","assets/markers/designer_14_r2_c4.png",false],
    ["png_buddhist_stupa","Buddhist Stupa","temple_buddhist","temple","assets/markers/designer_14_r2_c5.png",false],
    ["png_jagannath_temple","Jagannath Temple","temple_jagannath","temple","assets/markers/designer_14_r3_c1.png",false],
    ["png_ram_temple","Ram Temple","temple_ram","temple","assets/markers/designer_14_r3_c2.png",false],
    ["png_lakshmi_temple","Lakshmi Temple","temple_lakshmi","temple","assets/markers/designer_14_r3_c3.png",false],
    ["png_heritage_site","Heritage Shrine","temple_heritage","temple","assets/markers/designer_14_r3_c4.png",false],
    ["png_meditation_center","Meditation Centre / Ashram","ashram","temple","assets/markers/designer_14_r3_c5.png",false],
    ["png_bengali_restaurant","Bengali Restaurant","food","food","assets/markers/designer_14_r4_c1.png",false],
    ["png_food_stall","Food Stall","streetfood","food","assets/markers/designer_14_r4_c2.png",false],
    ["png_ice_cream","Ice Cream Shop","icecream","food","assets/markers/designer_14_r4_c3.png",false],
    ["png_tea_shop","Tea / Coffee Shop","cafe","food","assets/markers/designer_14_r4_c4.png",false],
    ["png_sweet_shop","Sweet Shop","sweetshop","food","assets/markers/designer_14_r4_c5.png",false],
    ["png_bakery","Bakery","bakery","food","assets/markers/designer_14_r5_c1.png",false],
    ["png_fast_food","Fast Food Outlet","fastfood","food","assets/markers/designer_14_r5_c2.png",false],
    ["png_bhog","Bhog / Prasad","bhog","food","assets/markers/designer_14_r5_c3.png",false],
    ["png_restaurant","Restaurant","restaurant","food","assets/markers/designer_14_r5_c4.png",false],
    ["png_grocery","Grocery Shop","grocery","shop","assets/markers/designer_14_r5_c5.png",false],
    ["png_book_shop","Book Shop / Stall","bookstall","shop","assets/markers/designer_15_r1_c1.png",false],
    ["png_print_shop","Print / Xerox Shop","xerox","shop","assets/markers/designer_15_r1_c2.png",false],
    ["png_fish_market","Fish Market","fish_market","shop","assets/markers/designer_15_r1_c3.png",false],
    ["png_vegetable_market","Vegetable Market","fruitshop","shop","assets/markers/designer_15_r1_c4.png",false],
    ["png_bazaar","Local Bazaar","market","shop","assets/markers/designer_15_r1_c5.png",false],
    ["png_supermarket","Supermarket","supermarket","shop","assets/markers/designer_15_r2_c1.png",false],
    ["png_shopping_mall","Shopping Mall","mall","shop","assets/markers/designer_15_r2_c2.png",false],
    ["png_general_shop","General Shop","department_store","shop","assets/markers/designer_15_r2_c3.png",false],
    ["png_clothing_shop","Clothing / Saree Shop","clothes","shop","assets/markers/designer_15_r2_c4.png",false],
    ["png_jewellery_shop","Jewellery Shop","jewellery","shop","assets/markers/designer_15_r2_c5.png",false],
    ["png_shoe_shop","Footwear Shop","footwear","shop","assets/markers/designer_15_r3_c1.png",false],
    ["png_electronics_shop","Electronics Shop","electronics","shop","assets/markers/designer_15_r3_c2.png",false],
    ["png_puja_shop","Puja Samagri Shop","puja_shop","shop","assets/markers/designer_15_r3_c3.png",false],
    ["png_flower_shop","Flower Shop","flower_shop","shop","assets/markers/designer_15_r3_c4.png",false],
    ["png_gift_shop","Gift Shop","gift_shop","shop","assets/markers/designer_15_r3_c5.png",false],
    ["png_camera_shop","Camera Shop","camera_shop","shop","assets/markers/designer_15_r4_c1.png",false],
    ["png_mobile_shop","Mobile Shop","mobile_shop","shop","assets/markers/designer_15_r4_c2.png",false],
    ["png_stationery","Stationery","stationery","shop","assets/markers/designer_15_r4_c3.png",false],
    ["png_pharmacy","Pharmacy / Medical Shop","medical","health","assets/markers/designer_15_r4_c4.png",false],
    ["png_hospital","Hospital","hospital","health","assets/markers/designer_15_r4_c5.png",false],
    ["png_clinic","Doctor / Clinic","clinic","health","assets/markers/designer_15_r5_c1.png",false],
    ["png_first_aid","First Aid Booth","first_aid","health","assets/markers/designer_15_r5_c2.png",false],
    ["png_ambulance","Ambulance Point","ambulance","health","assets/markers/designer_15_r5_c3.png",false],
    ["png_drinking_water","Drinking Water","water","facilities","assets/markers/designer_15_r5_c4.png",false],
    ["png_police","Police Assistance","police","facilities","assets/markers/designer_15_r5_c5.png",false],
    ["png_dd_01","School","school","facilities","assets/markers/dd_r1_c1.png",false],
    ["png_dd_02","College / University","college","facilities","assets/markers/dd_r1_c2.png",false],
    ["png_dd_03","Bank","bank","facilities","assets/markers/dd_r1_c3.png",false],
    ["png_dd_04","Masjid / Mosque","mosque","culture","assets/markers/dd_r1_c4.png",false],
    ["png_dd_05","Church","church","culture","assets/markers/dd_r1_c5.png",false],
    ["png_dd_06","Government Office","govt_office","facilities","assets/markers/dd_r2_c1.png",false],
    ["png_dd_07","Municipality Office","municipality","facilities","assets/markers/dd_r2_c2.png",false],
    ["png_dd_08","Post Office","post_office","facilities","assets/markers/dd_r2_c3.png",false],
    ["png_dd_09","Public Library","library","culture","assets/markers/dd_r2_c4.png",false],
    ["png_dd_10","Local Club / Sangha","local_club","culture","assets/markers/dd_r2_c5.png",false],
    ["png_dd_11","Community / Marriage Hall","community_hall","culture","assets/markers/dd_r3_c1.png",false],
    ["png_dd_12","Cricket Ground","cricket_ground","culture","assets/markers/dd_r3_c2.png",false],
    ["png_dd_13","Football Ground","football_ground","culture","assets/markers/dd_r3_c3.png",false],
    ["png_dd_14","Sports Stadium","stadium","culture","assets/markers/dd_r3_c4.png",false],
    ["png_dd_15","Gym / Fitness Centre","gym","health","assets/markers/dd_r3_c5.png",false],
    ["png_dd_16","Indoor Sports Complex","indoor_sports","culture","assets/markers/dd_r4_c1.png",false],
    ["png_dd_17","Swimming Pool","swimming_pool","culture","assets/markers/dd_r4_c2.png",false],
    ["png_dd_18","Coaching / Tuition Centre","coaching","facilities","assets/markers/dd_r4_c3.png",false],
    ["png_dd_19","Museum","museum","culture","assets/markers/dd_r4_c4.png",false],
    ["png_dd_20","Historical / Heritage Building","heritage_building","culture","assets/markers/dd_r4_c5.png",false],
    ["png_dd_21","Factory / Industrial Building","factory","facilities","assets/markers/dd_r5_c1.png",false],
    ["png_dd_22","Corporate / Business Office","corporate_office","facilities","assets/markers/dd_r5_c2.png",false],
    ["png_dd_23","Residential Apartment Complex","apartment","facilities","assets/markers/dd_r5_c3.png",false],
    ["png_dd_24","NGO / Charitable Organisation","ngo","facilities","assets/markers/dd_r5_c4.png",false],
    ["png_dd_25","Cooperative Society","cooperative","facilities","assets/markers/dd_r5_c5.png",false]
  ].map(([id,name,category,group,src,alternate])=>({id,name,category,group,src,alternate}));
  const avatars = pngAvatars;
  const byId = new Map(avatars.map(a=>[a.id,a]));
  const avatarBySubject = new Map(avatars.map(a=>[a.id.split(':').at(-1),a]));
  const frameById = new Map(frames.map(a=>[a.id,a]));
  const markerById = new Map(pngMarkers.map(a=>[a.id,a]));
  const markerDefaults = new Map(pngMarkers.filter(a=>!a.alternate).map(a=>[a.category,a]));
  function imageTag(src,cls){return '<img class="'+cls+'" src="./'+src+'" alt="" decoding="async" loading="eager" draggable="false">';}
  function frameImage(id){const frame=frameById.get(id);return frame?imageTag(frame.src,'puja-frame-image'):'';}
  function avatarCollection(a){return (a.src?'png-':'')+a.id.split(':')[1];}

  // Compatibility: old stored IDs are interpreted as the corresponding uploaded subject.
  const old = {'🪔':'diya','🌺':'lotus','🌸':'lotus','🐚':'shankha','🦚':'peacock','🐯':'tiger','🦉':'owl','🌙':'diya','⭐':'diya','🎨':'alpana','🧭':'chakra','👤':'diya'};
  const aliases={mace:'gada',bull:'nandi',serpent:'cobra',chariot:'ratha',ram:'rama',flower:'lotus'};
  function subjectAvatar(subject){return avatarBySubject.get(Object.hasOwn(aliases,subject)?aliases[subject]:subject);}
  function resolveAvatar(value,xp=Infinity){
    if(safePhoto(value))return value;
    const legacy=typeof value==='string'&&/^em:[abgr]:[a-z]+$/.test(value)?value.split(':')[2]:Object.hasOwn(old,value)?old[value]:'';
    const avatar=byId.get(value)||subjectAvatar(legacy);
    return avatar&&avatar.xp>=0&&xp>=avatar.xp?avatar.id:'png:a:diya';
  }
  function emblem(value){
    const avatar=byId.get(resolveAvatar(value))||byId.get('png:a:diya');
    return '<span class="puja-emblem puja-png-emblem">'+imageTag(avatar.src,'puja-avatar-image')+'</span>';
  }
  // Category IDs are stable, while the artwork may be upgraded without changing data.
  const existing = {pandal:'diya',pandal_durga:'durga',pandal_kali:'kali',temple:'temple',pandal_saraswati:'veena',pandal_laxmi:'lotus',pandal_ratha:'chariot',pandal_ganesh:'ganesha',pandal_shiva:'trishul',pandal_jagaddhatri:'lion',pandal_kartik:'peacock',pandal_vishwakarma:'gear',bonedi:'gate',food:'food',streetfood:'stall',mela:'wheel',medical:'pill',grocery:'grocery',activity:'stage',icecream:'icecream',bookstall:'book',xerox:'printer',other:'pin'};
  const extras = [
    ['pandal_krishna','Janmashtami / Krishna Puja','krishna','puja'],['pandal_radha','Radha Krishna Puja','flute','puja'],['pandal_ram','Ram Navami','ram','puja'],['pandal_hanuman','Hanuman Puja','hanuman','puja'],['pandal_chhath','Chhath Puja','sun','puja'],['pandal_mansa','Manasa Puja','serpent','puja'],['pandal_shitala','Shitala Puja','kalash','puja'],['pandal_annapurna','Annapurna Puja','food','puja'],['pandal_satyanarayan','Satyanarayan Puja','shankha','puja'],['pandal_jagannath','Jagannath Puja','jagannath','puja'],['pandal_dol','Dol Jatra / Holi','flower','puja'],['pandal_bipattarini','Bipattarini Puja','diya','puja'],['pandal_tara','Tara Puja','lotus','puja'],['pandal_ganga','Ganga Puja','water','puja'],['pandal_brahma','Brahma Puja','book','puja'],
    ['temple_shiva','Shiva Temple','shiva','temple'],['temple_kali','Kali Temple','kali','temple'],['temple_durga','Durga Temple','durga','temple'],['temple_krishna','Krishna Temple','krishna','temple'],['temple_ganesh','Ganesh Temple','ganesha','temple'],['temple_hanuman','Hanuman Temple','hanuman','temple'],['temple_jain','Jain Temple','temple','temple'],['temple_buddhist','Buddhist Monastery','wheel','temple'],['temple_jagannath','Jagannath Temple','jagannath','temple'],['temple_ram','Ram Temple','ram','temple'],['temple_lakshmi','Lakshmi Temple','lakshmi','temple'],['temple_heritage','Heritage Shrine','gate','temple'],['ashram','Ashram','om','temple'],
    ['cafe','Tea / Coffee Shop','cup','food'],['sweetshop','Sweet Shop / Mishti','sweet','food'],['bakery','Bakery','bread','food'],['fish_market','Fish Market','fish','shop'],['fastfood','Fast Food Outlet','food','food'],['bhog','Bhog / Prasad Distribution','kalash','food'],['water','Drinking Water Point','water','facilities'],['restaurant','Restaurant / Dining','food','food'],['fruitshop','Fruit and Vegetable Shop','leaf','shop'],['market','Local Market / Bazaar','market','shop'],['supermarket','Supermarket','cart','shop'],['mall','Shopping Mall','market','shop'],['department_store','Department Store','bag','shop'],['clothes','Clothing / Saree Shop','clothes','shop'],['jewellery','Jewellery Shop','jewels','shop'],['footwear','Footwear Shop','shoe','shop'],['electronics','Electronics Shop','phone','shop'],['puja_shop','Puja Samagri Shop','bell','shop'],['flower_shop','Flower Shop','flower','shop'],['gift_shop','Gift / Souvenir Shop','bag','shop'],['camera_shop','Camera Shop','camera','shop'],['mobile_shop','Mobile Shop','phone','shop'],['stationery','Stationery Shop','book','shop'],
    ['hospital','Hospital','hospital','health'],['clinic','Doctor / Clinic','medical','health'],['first_aid','First Aid Booth','medical','health'],['ambulance','Ambulance Point','ambulance','health'],['police','Police Assistance','shield','facilities'],['fire_station','Fire Service','fire','facilities'],['lost_found','Lost & Found','info','facilities'],['helpdesk','Information Desk','info','facilities'],['toilet','Public Toilet','toilet','facilities'],['atm','ATM / Cash Point','atm','facilities'],['rest_area','Rest Area','bed','facilities'],['charging','Charging Point','charging','facilities'],['petrol','Fuel Station','fuel','travel'],['parking','Parking','parking','travel'],['bike_parking','Bike Parking','bike','travel'],['bus_stop','Bus Stop','bus','travel'],['rail_station','Railway Station','train','travel'],['taxi','Taxi / Auto Stand','car','travel'],['metro','Metro Station','train','travel'],['ferry','Ferry Ghat','boat','travel'],['bridge','Bridge','bridge','travel'],['entry_gate','Entry Gate','gate','facilities'],['exit_gate','Exit Gate','gate','facilities'],['queue_point','Queue Point','clock','facilities'],['ticket_counter','Ticket Counter','ticket','facilities'],['hotel','Hotel / Guest House','bed','facilities'],['park','Park / Garden','park','culture'],['theme_pandal','Festival Art Installation','alpana','culture'],['music_stage','Music Stage','music','culture'],['photo_point','Photo Spot','camera','culture'],['exhibition','Art Exhibition','photo','culture'],['temporary_camp','Volunteer Camp','tent','facilities'],['dhak_stage','Dhak Performance','dhak','culture'],['immersion_ghat','Visarjan Ghat','boat','culture']
  ];
  const knownCategories=new Set([...Object.keys(existing),...extras.map(x=>x[0])]);
  for(const m of pngMarkers){
    if(!knownCategories.has(m.category)){extras.push([m.category,m.name,'pin',m.group]);knownCategories.add(m.category);}
  }
  const groupColors={puja:'#ab342b',temple:'#a06525',food:'#b8581c',shop:'#187867',health:'#b82b43',facilities:'#475d9b',travel:'#28738a',culture:'#87488d'};
  // Festival categories absent from the dedicated marker sheets use matching uploaded deity/symbol artwork.
  const festivalSubjects={pandal:'durga',pandal_durga:'durga',pandal_kali:'kali',pandal_saraswati:'saraswati',pandal_laxmi:'lakshmi',pandal_ratha:'ratha',pandal_ganesh:'ganesha',pandal_shiva:'shiva',pandal_jagaddhatri:'lion',pandal_kartik:'kartik',pandal_vishwakarma:'vajra',bonedi:'temple',pandal_krishna:'krishna',pandal_radha:'radha',pandal_ram:'rama',pandal_hanuman:'hanuman',pandal_chhath:'kalash',pandal_mansa:'cobra',pandal_shitala:'kalash',pandal_annapurna:'kalash',pandal_satyanarayan:'shankha',pandal_jagannath:'jagannath',pandal_dol:'lotus',pandal_bipattarini:'diya',pandal_tara:'lotus',pandal_ganga:'kalash',pandal_brahma:'temple'};
  const defaultMarker=category=>{
    const png=markerDefaults.get(category);if(png)return png;
    const avatar=Object.hasOwn(festivalSubjects,category)?subjectAvatar(festivalSubjects[category]):null;
    return avatar?{id:'avatar_'+avatar.id.split(':').at(-1),src:avatar.src}:markerById.get('png_featured_place');
  };
  function markerValue(category,value){
    const key=typeof value==='string'&&value.startsWith('art:')?value.slice(4):'';
    // A saved explicit PNG stays selected. Old vector/emoji values become the category's artwork.
    return 'art:'+(markerById.has(key)?key:defaultMarker(category).id);
  }
  function marker(category,value){
    const key=markerValue(category,value).slice(4);
    const asset=markerById.get(key)||defaultMarker(category);
    return imageTag(asset.src,'puja-marker-image');
  }
  function glyph(key,cls='puja-glyph'){return imageTag((markerById.get(key)||subjectAvatar(key)||defaultMarker('other')).src,cls);}
  function safePhoto(value){
    if(typeof value!=='string')return false;
    if(value.length<=52000 && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(value))return true;
    try{const u=new URL(value);return value.length<=1024&&u.protocol==='https:'&&/^lh[0-9]+\.googleusercontent\.com$/.test(u.hostname)&&!u.username&&!u.password&&!u.port;}catch{return false;}
  }
  root.PujaArt=Object.freeze({avatars,tiers,byId,extras,existing,groupColors,marker,glyph,emblem,markerValue,safePhoto,resolveAvatar,pngAvatars,frames,frameById,frameImage,avatarCollection,pngMarkers,markerById,markerDefaults,keys:[...markerById.keys()]});
})(typeof window!=='undefined'?window:globalThis);

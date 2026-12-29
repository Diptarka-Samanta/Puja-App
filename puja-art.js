/* Original Puja App vector artwork. Data from the database is never inserted as SVG. */
(function(root) {
  'use strict';
  // All paths are authored in a shared 48 x 48 viewBox.
  const art = {
    diya:'M5 31 Q24 46 43 31 L39 37 Q24 48 9 37Z M24 29 C10 19 24 15 24 4 C39 18 31 25 24 29Z M24 27 Q19 23 24 17 Q29 23 24 27',
    lotus:'M24 39 Q4 38 3 22 Q15 20 24 34 Q33 20 45 22 Q44 38 24 39Z M24 34 Q10 17 24 5 Q38 17 24 34Z M24 34 Q7 27 10 11 Q19 13 24 34 Q29 13 38 11 Q41 27 24 34',
    shankha:'M8 39 Q15 29 13 24 Q5 13 18 6 Q32 0 40 15 Q50 32 24 39 L16 45Z M15 24 Q18 13 30 15 Q39 17 34 25 Q29 32 23 26 Q19 21 26 21 M14 33 L23 39 M12 37 L19 43',
    trishul:'M24 45 V5 M14 7 Q8 12 11 24 Q15 30 24 30 Q33 30 37 24 Q40 12 34 7 M19 10 L24 3 29 10 M8 11 L14 5 16 13 M32 13 L34 5 40 11 M18 34 H30',
    chakra:'M24 4 L28 13 36 7 36 17 46 17 39 25 44 34 34 34 32 44 24 38 16 44 14 34 4 34 9 25 2 17 12 17 12 7 20 13Z M24 13 A11 11 0 1 1 23.9 13 M24 20 V28 M20 24 H28',
    durga:'M8 16 L12 6 19 12 24 3 29 12 36 6 40 16Z M11 20 Q10 34 24 43 Q38 34 37 20 M13 24 Q18 20 22 25 M26 25 Q30 20 35 24 M18 29 H19 M29 29 H30 M24 20 L22 24 24 28 26 24Z M20 35 Q24 38 28 35 M7 24 Q1 33 9 36 M41 24 Q47 33 39 36',
    kali:'M9 17 Q5 3 24 4 Q43 3 39 17 M10 18 L15 9 24 15 33 9 38 18 M10 20 Q8 36 24 42 Q40 36 38 20 M14 24 L21 26 14 28Z M34 24 L27 26 34 28Z M24 18 L22 22 24 25 26 22Z M19 33 H29 Q31 43 24 45 Q17 43 19 33 M6 19 L3 42 M42 19 L45 42',
    ganesha:'M9 17 Q0 10 3 28 Q7 37 15 28 M39 17 Q48 10 45 28 Q41 37 33 28 M12 15 L17 8 24 3 31 8 36 15 M11 16 H37 M15 19 Q13 32 24 31 L25 40 Q28 47 35 39 M20 24 H21 M28 24 H29 M16 31 L13 37 M31 31 L34 36',
    shiva:'M13 14 Q9 4 24 4 Q38 4 35 14 M24 4 L24 1 M33 7 Q39 3 40 10 M10 15 H38 M13 19 H35 M21 23 H27 M11 21 Q11 37 24 45 Q37 37 37 21 M15 28 Q18 25 21 28 M27 28 Q30 25 33 28 M21 36 Q24 38 27 36 M24 25 V30',
    krishna:'M9 17 L15 7 24 13 33 7 39 17 M24 13 Q24 1 35 1 Q39 10 30 13 M11 20 Q10 34 24 43 Q38 34 37 20 M15 25 Q19 22 22 25 M26 25 Q29 22 33 25 M7 36 L42 25 M12 34 L14 38 M30 28 L32 32 M36 26 L38 30',
    lakshmi:'M9 16 L13 7 20 12 24 3 28 12 35 7 39 16Z M12 20 Q12 34 24 40 Q36 34 36 20 M16 25 Q19 22 22 25 M26 25 Q29 22 32 25 M24 19 V23 M21 32 H27 M5 37 Q13 30 24 43 Q35 30 43 37 Q40 46 24 46 Q8 46 5 37',
    saraswati:'M9 16 L24 4 39 16 M12 20 Q12 33 24 39 Q36 33 36 20 M16 24 L21 25 M27 25 L32 24 M21 31 H27 M8 39 C1 29 14 27 18 35 L39 8 L44 11 22 42 Q13 48 8 39Z M29 26 L33 29',
    jagannath:'M6 12 L24 3 42 12 M8 15 H40 V39 H8Z M13 24 A8 8 0 1 0 29 24 A8 8 0 0 0 13 24 M19 24 H20 M29 24 A5 5 0 1 0 39 24 A5 5 0 0 0 29 24 M34 24 H35 M18 34 Q24 39 30 34',
    lion:'M24 3 L32 7 39 6 44 16 41 25 45 32 34 40 24 46 14 40 3 32 7 25 4 16 9 6 16 7Z M10 19 L18 14 24 18 30 14 38 19 34 32 24 43 14 32Z M15 23 L21 25 M33 23 L27 25 M19 30 L24 34 29 30Z M24 34 V38',
    tiger:'M8 10 Q2 1 14 5 L24 10 34 5 Q46 1 40 10 L43 31 24 45 5 31Z M13 17 L20 22 M35 17 L28 22 M24 10 V20 M7 26 L14 28 M41 26 L34 28 M17 30 L24 35 31 30 24 28Z M24 35 V39',
    owl:'M5 7 L16 13 Q24 8 32 13 L43 7 40 33 24 46 8 33Z M10 23 A7 7 0 1 0 24 23 A7 7 0 0 0 10 23 M24 23 A7 7 0 1 0 38 23 A7 7 0 0 0 24 23 M17 23 H18 M30 23 H31 M20 32 L24 37 28 32Z',
    peacock:'M24 38 Q5 38 4 17 Q7 4 17 9 Q24 0 31 9 Q41 4 44 17 Q43 38 24 38Z M24 38 L13 16 M24 38 L24 10 M24 38 L35 16 M20 44 Q29 37 24 24 Q22 18 28 17 L33 20 28 22 M10 15 Q13 10 16 15 Q13 22 10 15 M32 15 Q35 10 38 15 Q35 22 32 15',
    mouse:'M15 18 Q1 7 4 23 Q5 33 15 29 M33 18 Q47 7 44 23 Q43 33 33 29 M15 17 Q24 9 33 17 L38 29 24 43 10 29Z M17 26 H18 M30 26 H31 M21 35 L24 38 27 35Z M24 43 Q42 46 44 36 M12 32 L4 36 M36 32 L44 36',
    bull:'M7 17 Q1 12 5 3 Q9 13 18 13 H30 Q39 13 43 3 Q47 12 41 17 L37 33 24 45 11 33Z M12 19 L20 23 M36 19 L28 23 M17 33 H31 L29 39 H19Z M24 14 V21',
    swan:'M7 29 Q14 37 26 27 L29 13 Q29 3 37 5 Q44 6 44 12 L38 14 34 29 Q29 46 10 39Z M8 28 Q3 18 3 16 Q19 17 25 30 M9 30 Q17 32 23 30 M37 10 H38',
    garuda:'M24 20 L13 9 3 4 6 21 14 33 24 45 34 33 42 21 45 4 35 9Z M7 13 L17 24 M41 13 L31 24 M17 12 L24 5 31 12 24 22Z M19 27 L24 33 29 27 M24 33 V40',
    makara:'M5 23 Q7 6 26 9 L42 18 45 27 37 34 27 26 22 36 11 40 4 33Z M10 20 L20 15 29 20 M25 19 H26 M30 24 L38 28 44 27 M12 31 Q15 24 20 31 M13 39 L12 44',
    serpent:'M24 4 Q5 5 9 23 L18 31 24 22 30 31 39 23 Q43 5 24 4Z M12 12 L19 20 M36 12 L29 20 M20 15 H21 M27 15 H28 M22 23 L24 26 26 23 M24 27 Q33 34 20 37 Q10 43 26 45 H37',
    damaru:'M10 7 Q24 1 38 7 L29 24 38 41 Q24 47 10 41 L19 24Z M10 7 Q24 14 38 7 M10 41 Q24 34 38 41 M19 24 H29 M13 17 L35 33 M35 17 L13 33 M19 24 L4 20 M29 24 L44 26',
    veena:'M8 30 Q0 39 10 45 Q21 50 25 40 L24 34 43 10 38 5 18 29Z M11 33 A5 5 0 1 0 21 33 A5 5 0 0 0 11 33 M19 35 L40 8 M24 22 L29 26 M29 16 L34 20',
    mace:'M24 44 V27 M19 31 H29 M12 5 L24 2 36 5 42 15 36 25 24 28 12 25 6 15Z M12 5 L18 15 12 25 M24 2 L24 28 M36 5 L30 15 36 25 M6 15 H42',
    bow:'M8 5 Q43 6 43 24 Q43 42 8 43 M8 5 L27 24 8 43 M4 24 H43 M35 18 L43 24 35 30 M9 20 V28',
    sword:'M6 42 L13 35 M10 29 L19 38 M14 32 L35 5 44 3 42 12 19 36 M18 28 L37 9 M3 39 L9 45',
    bell:'M16 11 Q16 3 24 3 Q32 3 32 11 M13 12 Q24 6 35 12 L38 30 44 36 H4 L10 30Z M19 40 Q24 48 29 40 M12 29 H36',
    kalash:'M13 14 H35 L32 22 Q44 32 34 43 H14 Q4 32 16 22Z M13 18 H35 M12 35 H36 M16 14 L8 7 19 8 24 1 29 8 40 7 32 14 M24 25 L20 30 24 33 28 30Z',
    crown:'M5 14 L15 22 24 5 33 22 43 14 38 36 H10Z M10 40 H38 M24 26 L20 30 24 34 28 30Z M15 27 L12 30 M33 27 L36 30',
    temple:'M3 43 H45 M6 38 H42 V43 M10 38 V22 H38 V38 M16 22 L24 3 32 22Z M24 3 V1 M20 38 V29 Q24 25 28 29 V38 M7 22 H41 M13 27 V33 M35 27 V33',
    chariot:'M8 34 H40 V39 H8Z M10 34 V15 H38 V34 M7 15 L24 3 41 15Z M24 3 V1 M16 34 V21 H32 V34 M13 40 A4 4 0 1 0 21 40 A4 4 0 0 0 13 40 M27 40 A4 4 0 1 0 35 40 A4 4 0 0 0 27 40',
    dhak:'M5 9 Q24 2 43 9 L38 39 Q24 46 10 39Z M5 9 Q24 16 43 9 M10 39 Q24 32 38 39 M10 14 L37 35 M38 14 L11 35 M5 2 L23 15 M38 2 L30 14',
    alpana:'M24 3 Q31 11 24 20 Q17 11 24 3 M45 24 Q37 31 28 24 Q37 17 45 24 M24 45 Q17 37 24 28 Q31 37 24 45 M3 24 Q11 17 20 24 Q11 31 3 24 M9 9 L21 21 M39 9 L27 21 M39 39 L27 27 M9 39 L21 27 M24 20 A4 4 0 1 0 28 24 A4 4 0 0 0 24 20',
    dhunuchi:'M5 23 H43 Q39 34 28 35 V40 H35 V44 H13 V40 H20 V35 Q9 34 5 23Z M16 19 Q9 13 16 8 Q21 4 17 1 M24 19 Q17 13 24 8 Q29 4 25 1 M32 19 Q25 13 32 8 Q37 4 33 1',
    tilak:'M7 15 Q24 8 41 15 M7 23 Q24 16 41 23 M7 31 Q24 24 41 31 M24 5 L19 26 24 43 29 26Z',
    flower:'M24 4 Q33 3 32 15 Q45 8 45 20 Q45 30 35 31 Q41 43 30 45 Q24 45 24 37 Q24 45 16 45 Q5 43 13 31 Q3 30 3 20 Q3 8 16 15 Q15 3 24 4Z M24 18 A6 6 0 1 1 23.9 18',
    moon:'M30 3 Q12 17 24 33 Q34 44 45 33 Q39 47 22 45 Q4 43 3 25 Q2 8 20 4Z',
    sun:'M24 1 V8 M24 40 V47 M1 24 H8 M40 24 H47 M7 7 L13 13 M35 35 L41 41 M7 41 L13 35 M35 13 L41 7 M24 12 A12 12 0 1 0 24 36 A12 12 0 1 0 24 12',
    book:'M24 12 Q12 3 3 8 V39 Q14 34 24 43 Q34 34 45 39 V8 Q36 3 24 12 V43 M8 16 L18 19 M8 24 L18 27 M30 19 L40 16 M30 27 L40 24',
    gear:'M18 4 H30 L32 11 39 10 44 19 39 24 44 29 39 38 32 37 30 44 H18 L16 37 9 38 4 29 9 24 4 19 9 10 16 11Z M24 16 A8 8 0 1 0 24 32 A8 8 0 1 0 24 16',
    food:'M5 31 H43 L39 38 H9Z M8 29 Q9 12 24 12 Q39 12 40 29 M24 12 V7 M20 7 H28 M3 42 H45',
    stall:'M4 9 H44 L47 20 Q42 26 36 20 Q30 26 24 20 Q18 26 12 20 Q6 26 1 20Z M7 24 V44 H41 V24 M7 32 H41 M18 44 V33',
    wheel:'M24 3 A18 18 0 1 0 24 39 A18 18 0 1 0 24 3 M24 3 V39 M6 21 H42 M11 8 L37 34 M37 8 L11 34 M14 45 L24 26 34 45 M9 45 H39',
    medical:'M16 3 H32 V16 H45 V32 H32 V45 H16 V32 H3 V16 H16Z',
    pill:'M8 40 Q-1 31 8 22 L22 8 Q31 -1 40 8 Q49 17 40 26 L26 40 Q17 49 8 40Z M15 15 L33 33',
    grocery:'M5 17 H43 L37 43 H11Z M12 17 L19 5 M36 17 L29 5 M16 25 L18 36 M24 25 V36 M32 25 L30 36',
    mask:'M5 10 Q24 4 43 10 L39 29 Q24 46 9 29Z M11 19 Q16 13 21 19 M27 19 Q32 13 37 19 M16 27 Q24 36 32 27',
    icecream:'M12 20 Q3 13 12 6 Q17 0 24 6 Q31 0 36 6 Q45 13 36 20Z M12 20 L24 45 36 20 M17 30 L30 30 M20 37 L28 25',
    printer:'M12 3 H36 V15 H12Z M5 15 H43 V35 H36 V45 H12 V35 H5Z M12 29 H36 V45 H12Z M34 22 H38',
    pin:'M24 44 Q4 24 7 15 Q10 3 24 3 Q38 3 41 15 Q44 24 24 44Z M24 11 A7 7 0 1 0 24 25 A7 7 0 1 0 24 11',
    cup:'M6 15 H32 V31 Q29 39 19 39 Q9 39 6 31Z M32 19 H39 Q46 19 42 28 Q39 32 32 32 M2 44 H37 M13 11 Q7 4 15 1 M24 11 Q18 4 26 1',
    sweet:'M4 36 H44 M8 34 L15 24 25 34 M21 34 L30 20 40 34 M10 23 L19 9 29 23 M20 16 L26 8 32 16 M12 41 H36',
    bread:'M5 29 Q0 15 10 10 Q24 3 38 10 Q48 15 43 29 L39 41 H9Z M15 17 L20 23 M24 15 L29 21 M33 17 L38 23',
    fish:'M5 24 Q20 5 36 24 L45 11 V37 L36 24 Q20 43 5 24Z M14 24 H16 M24 15 Q29 24 24 33',
    water:'M24 3 Q10 20 10 31 A14 14 0 1 0 38 31 Q38 20 24 3Z M17 30 Q17 36 23 38',
    hospital:'M4 45 V16 H16 V4 H32 V16 H44 V45Z M19 10 H29 M24 5 V15 M10 23 H16 M32 23 H38 M10 30 H16 M32 30 H38 M20 45 V33 H28 V45',
    shield:'M24 3 L43 10 V24 Q42 37 24 46 Q6 37 5 24 V10Z M15 24 L21 30 33 17',
    ambulance:'M3 15 H28 V35 H3Z M28 21 H37 L44 29 V35 H28Z M9 24 H21 M15 18 V30 M8 39 A4 4 0 1 0 16 39 A4 4 0 0 0 8 39 M32 39 A4 4 0 1 0 40 39 A4 4 0 0 0 32 39',
    cart:'M3 5 H9 L16 32 H38 L45 13 H12 M17 40 A4 4 0 1 0 25 40 A4 4 0 0 0 17 40 M32 40 A4 4 0 1 0 40 40 A4 4 0 0 0 32 40',
    bag:'M8 13 H40 L44 45 H4Z M16 15 V10 Q16 2 24 2 Q32 2 32 10 V15',
    market:'M3 16 L24 3 45 16Z M6 20 H42 V45 H6Z M14 24 V40 M24 24 V40 M34 24 V40 M3 45 H45',
    clothes:'M4 11 L16 5 Q24 16 32 5 L44 11 39 25 33 22 V44 H15 V22 L9 25Z',
    jewels:'M4 14 L13 5 H35 L44 14 24 44Z M4 14 H44 M13 5 L18 14 24 44 30 14 35 5 M18 14 L24 5 30 14',
    shoe:'M5 13 L15 15 19 27 35 31 Q45 32 45 39 H5Z M5 43 H45 M20 29 L23 24 M27 31 L30 26',
    camera:'M4 14 H15 L19 7 H29 L33 14 H44 V41 H4Z M24 19 A9 9 0 1 0 24 37 A9 9 0 1 0 24 19',
    phone:'M13 3 H35 V45 H13Z M17 9 H31 V35 H17Z M23 40 H25',
    bus:'M7 6 H41 V37 H7Z M11 11 H37 V25 H11Z M11 30 H16 M32 30 H37 M12 37 V43 H18 V37 M30 37 V43 H36 V37',
    train:'M10 4 H38 V36 H10Z M14 9 H34 V23 H14Z M15 29 H17 M31 29 H33 M17 36 L8 45 M31 36 L40 45 M13 41 H35',
    car:'M5 26 L12 12 H36 L43 26 V39 H5Z M11 26 H37 M10 32 H15 M33 32 H38 M9 39 V44 M39 39 V44',
    bike:'M10 24 A10 10 0 1 0 10 44 A10 10 0 0 0 10 24 M38 24 A10 10 0 1 0 38 44 A10 10 0 0 0 38 24 M10 34 L21 15 32 34 H10 L21 15 H32 L38 34 M17 15 H25 M30 7 H38 L32 15',
    parking:'M6 3 H42 V45 H6Z M17 36 V12 H26 Q36 12 36 22 Q36 30 26 30 H17',
    toilet:'M13 4 A5 5 0 1 0 13 14 A5 5 0 0 0 13 4 M35 4 A5 5 0 1 0 35 14 A5 5 0 0 0 35 4 M8 18 H18 V32 H15 V45 H11 V32 H8Z M30 18 H40 L44 35 H38 V45 H32 V35 H26Z M24 4 V45',
    atm:'M4 6 H44 V42 H4Z M8 10 H40 V25 H8Z M14 30 H34 M14 36 H34 M18 17 H30',
    info:'M24 3 A21 21 0 1 0 24 45 A21 21 0 1 0 24 3 M24 14 V15 M24 22 V35 M20 35 H28',
    fire:'M24 3 Q39 14 36 24 Q43 20 43 32 Q43 45 24 45 Q5 45 5 32 Q5 22 14 16 Q11 24 17 25 Q19 15 24 3Z M24 28 Q16 34 20 41 H28 Q32 34 24 28Z',
    gate:'M3 44 H45 M6 44 V19 L24 4 42 19 V44 M15 44 V26 Q24 16 33 26 V44 M6 19 H42',
    stage:'M3 5 H45 V44 H3Z M3 5 Q20 17 13 31 L3 39 M45 5 Q28 17 35 31 L45 39 M14 37 H34 M18 44 V37 M30 44 V37',
    bed:'M4 45 V10 M44 45 V20 H4 M4 36 H44 M9 15 H18 V20 M18 20 Q28 11 44 20',
    park:'M24 2 L8 20 H16 L4 34 H21 V45 H27 V34 H44 L32 20 H40Z',
    bridge:'M3 42 H45 M3 30 H45 M8 30 V14 M40 30 V14 M8 14 Q24 37 40 14 M15 25 V30 M24 28 V30 M33 25 V30',
    boat:'M4 32 H44 L36 43 H12Z M24 4 V31 M24 5 L40 27 H24 M20 12 L8 27 H20Z',
    fuel:'M7 45 V5 H31 V45 M11 10 H27 V23 H11Z M31 31 Q41 43 42 29 V15 L37 10 M3 45 H35',
    charging:'M9 5 H39 V43 H9Z M26 9 L15 26 H24 L22 39 34 20 H25Z',
    clock:'M24 3 A21 21 0 1 0 24 45 A21 21 0 1 0 24 3 M24 10 V24 L33 29',
    music:'M19 34 V10 L40 5 V27 M19 15 L40 10 M19 34 Q5 28 5 39 Q19 48 19 34 M40 27 Q26 21 26 32 Q40 41 40 27',
    photo:'M5 7 H43 V41 H5Z M10 35 L20 23 27 32 35 19 43 35 M16 13 A4 4 0 1 0 16 21 A4 4 0 0 0 16 13',
    tent:'M2 43 L24 5 46 43Z M15 43 L24 22 33 43 M24 5 V1',
    ticket:'M4 12 H44 V20 Q35 24 44 28 V36 H4 V28 Q13 24 4 20Z M29 13 V35',
    elephant:'M5 15 Q5 5 22 5 Q34 5 38 15 L45 25 V38 Q42 45 35 39 V30 H29 V42 H22 V30 H13 V42 H6Z M28 12 Q18 12 20 25 H31 M39 19 H40',
    flag:'M9 45 V3 M9 5 H40 L29 14 40 23 H9',
    hanuman:'M12 8 L24 3 36 8 39 19 Q40 32 24 43 Q8 32 9 19Z M15 21 L21 23 M27 23 L33 21 M24 13 V18 M15 30 Q24 25 33 30 L29 36 H19Z M5 27 Q0 16 9 15 M43 27 Q48 16 39 15',
    ram:'M10 15 L16 7 24 3 32 7 38 15 M12 19 Q12 35 24 43 Q36 35 36 19 M16 25 L21 27 M27 27 L32 25 M24 18 V23 M20 34 H28 M3 7 Q17 24 3 41 M3 7 L10 24 3 41',
    om:'M8 13 Q26 4 28 15 Q28 21 18 24 Q36 22 38 34 Q38 45 23 44 Q10 43 7 32 M28 15 Q35 19 40 10 M31 7 Q36 0 41 5 M17 24 Q26 28 23 35',
    leaf:'M5 42 Q15 22 41 5 Q48 35 18 39Z M12 36 L35 13 M20 28 L19 17 M28 20 L39 21'
  };
  const motifs = [
    ['diya','Sacred flame'],['lotus','Padma'],['shankha','Shankha'],['trishul','Trishul'],['chakra','Sudarshan Chakra'],['durga','Maa Durga'],['kali','Maa Kali'],['ganesha','Ganesha'],['shiva','Mahadev'],['krishna','Krishna'],['lakshmi','Maa Lakshmi'],['saraswati','Maa Saraswati'],['jagannath','Jagannath'],['lion','Singha'],['tiger','Bagh'],['owl','Pecha'],['peacock','Mayur'],['mouse','Mushak'],['bull','Nandi'],['swan','Hamsa'],['garuda','Garuda'],['makara','Makara'],['serpent','Naga'],['damaru','Damaru'],['veena','Veena'],['mace','Gada'],['bow','Dhanush'],['sword','Khadga'],['bell','Ghanta'],['kalash','Kalash'],['crown','Mukut'],['temple','Mandir'],['chariot','Ratha'],['dhak','Dhak'],['alpana','Alpona'],['dhunuchi','Dhunuchi']
  ];
  const tiers = [
    {id:'a',name:'Alpona',xp:0,color:'#ffd1a0',bg:'#772e33'},
    {id:'b',name:'Copper',xp:250,color:'#ffbe83',bg:'#3f241d'},
    {id:'g',name:'Gold',xp:500,color:'#ffe5a0',bg:'#503c16'},
    {id:'r',name:'Royal',xp:1000,color:'#a9f3f5',bg:'#173b4b'}
  ];
  const legacyAvatars = tiers.flatMap(t=>motifs.map(([motif,name])=>({...t,id:'em:'+t.id+':'+motif,tier:t.name,motif,name})));
  // Source coordinates refer to the original uploaded PNGs (no renamed or duplicated artwork).
  const pngAvatars = [
    ["png:a:cat","Sacred Cat",0,"designer_9_10/designer_9_r1_c1.png","symbols"],
    ["png:b:trishul","Trishul",250,"designer_9_10/designer_9_r1_c2.png","symbols"],
    ["png:b:chakra","Sudarshan Chakra",250,"designer_9_10/designer_9_r1_c3.png","symbols"],
    ["png:b:gada","Gada (Mace)",250,"designer_9_10/designer_9_r1_c4.png","symbols"],
    ["png:b:bow","Dhanush (Bow)",250,"designer_9_10/designer_9_r1_c5.png","symbols"],
    ["png:b:sword","Khadga (Sword)",250,"designer_9_10/designer_9_r2_c1.png","symbols"],
    ["png:g:vajra","Vajra",500,"designer_9_10/designer_9_r2_c2.png","symbols"],
    ["png:g:parashu","Parashu (Axe)",500,"designer_9_10/designer_9_r2_c3.png","symbols"],
    ["png:b:spear","Shakti (Spear)",250,"designer_9_10/designer_9_r2_c4.png","symbols"],
    ["png:a:diya","Diya",0,"designer_9_10/designer_9_r2_c5.png","symbols"],
    ["png:a:lotus","Padma (Lotus)",0,"designer_9_10/designer_9_r3_c1.png","symbols"],
    ["png:a:shankha","Shankha",0,"designer_9_10/designer_9_r3_c2.png","symbols"],
    ["png:b:damaru","Damaru",250,"designer_9_10/designer_9_r3_c3.png","symbols"],
    ["png:b:veena","Veena",250,"designer_9_10/designer_9_r3_c4.png","symbols"],
    ["png:a:bell","Ghanta",0,"designer_9_10/designer_9_r3_c5.png","symbols"],
    ["png:b:kalash","Kalash",250,"designer_9_10/designer_9_r4_c1.png","symbols"],
    ["png:g:crown","Mukut",500,"designer_9_10/designer_9_r4_c2.png","symbols"],
    ["png:b:rudraksha","Rudraksha Mala",250,"designer_9_10/designer_9_r4_c3.png","symbols"],
    ["png:a:tulsi","Tulsi",0,"designer_9_10/designer_9_r4_c4.png","symbols"],
    ["png:b:temple","Mandir",250,"designer_9_10/designer_9_r4_c5.png","symbols"],
    ["png:b:ratha","Ratha",250,"designer_9_10/designer_9_r5_c1.png","symbols"],
    ["png:a:dhak","Dhak",0,"designer_9_10/designer_9_r5_c2.png","symbols"],
    ["png:a:alpana","Alpona",0,"designer_9_10/designer_9_r5_c3.png","symbols"],
    ["png:b:dhunuchi","Dhunuchi",250,"designer_9_10/designer_9_r5_c4.png","symbols"],
    ["png:g:shankha_sound","Sounding Shankha",500,"designer_9_10/designer_9_r5_c5.png","symbols"],
    ["png:r:durga","Maa Durga",1000,"designer_9_10/designer_10_r1_c1.png","divine"],
    ["png:r:kali","Maa Kali",1000,"designer_9_10/designer_10_r1_c2.png","divine"],
    ["png:r:ganesha","Ganesha",1000,"designer_9_10/designer_10_r1_c3.png","divine"],
    ["png:r:shiva","Mahadev",1000,"designer_9_10/designer_10_r1_c4.png","divine"],
    ["png:r:krishna","Krishna",1000,"designer_9_10/designer_10_r1_c5.png","divine"],
    ["png:r:lakshmi","Maa Lakshmi",1000,"designer_9_10/designer_10_r2_c1.png","divine"],
    ["png:r:saraswati","Maa Saraswati",1000,"designer_9_10/designer_10_r2_c2.png","divine"],
    ["png:r:jagannath","Jagannath",1000,"designer_9_10/designer_10_r2_c3.png","divine"],
    ["png:g:hanuman","Hanuman",500,"designer_9_10/designer_10_r2_c4.png","divine"],
    ["png:r:rama","Shri Rama",1000,"designer_9_10/designer_10_r2_c5.png","divine"],
    ["png:r:radha","Radha",1000,"designer_9_10/designer_10_r3_c1.png","divine"],
    ["png:g:kartik","Kartik",500,"designer_9_10/designer_10_r3_c2.png","divine"],
    ["png:g:lion","Singha (Lion)",500,"designer_9_10/designer_10_r3_c3.png","divine"],
    ["png:g:tiger","Bagh (Tiger)",500,"designer_9_10/designer_10_r3_c4.png","divine"],
    ["png:b:owl","Pecha (Owl)",250,"designer_9_10/designer_10_r3_c5.png","divine"],
    ["png:a:peacock","Mayur (Peacock)",0,"designer_9_10/designer_10_r4_c1.png","divine"],
    ["png:a:mouse","Mushak (Mouse)",0,"designer_9_10/designer_10_r4_c2.png","divine"],
    ["png:g:nandi","Nandi",500,"designer_9_10/designer_10_r4_c3.png","divine"],
    ["png:g:swan","Hamsa (Swan)",500,"designer_9_10/designer_10_r4_c4.png","divine"],
    ["png:g:garuda","Garuda",500,"designer_9_10/designer_10_r4_c5.png","divine"],
    ["png:g:makara","Makara",500,"designer_9_10/designer_10_r5_c1.png","divine"],
    ["png:g:cobra","Naga (Cobra)",500,"designer_9_10/designer_10_r5_c2.png","divine"],
    ["png:g:elephant","Elephant",500,"designer_9_10/designer_10_r5_c3.png","divine"],
    ["png:g:horse","Horse",500,"designer_9_10/designer_10_r5_c4.png","divine"],
    ["png:b:dog","Dog",250,"designer_9_10/designer_10_r5_c5.png","divine"]
  ].map(([id,name,xp,src,collection])=>({id,name,xp,src,collection,tier:tiers.find(t=>t.xp===xp).name}));
  const frames = [
    ["bronze","Bronze",0,"designer_8/designer_8_r1_c1.png"],
    ["silver","Silver",250,"designer_8/designer_8_r1_c2.png"],
    ["gold","Gold",500,"designer_8/designer_8_r1_c3.png"],
    ["emerald","Emerald",1000,"designer_8/designer_8_r2_c1.png"],
    ["amethyst","Amethyst",2500,"designer_8/designer_8_r2_c2.png"],
    ["diamond","Diamond",5000,"designer_8/designer_8_r2_c3.png"]
  ].map(([id,name,xp,src])=>({id,name,xp,src}));
  const pngMarkers = [
    ["png_pandal_art","Festival Art Installation","theme_pandal","culture","others/designer_11_r1_c1.png",false],
    ["png_music_event","Music Stage","music_stage","culture","others/designer_11_r1_c2.png",false],
    ["png_photo_spot","Photo Spot","photo_point","culture","others/designer_11_r1_c3.png",false],
    ["png_art_gallery","Art Gallery","exhibition","culture","others/designer_11_r1_c4.png",false],
    ["png_dhak_performance","Dhak Performance","dhak_stage","culture","others/designer_11_r1_c5.png",false],
    ["png_immersion","Visarjan Ghat","immersion_ghat","culture","others/designer_11_r2_c1.png",false],
    ["png_featured_place","Featured Place","featured_place","culture","others/designer_11_r2_c2.png",false],
    ["png_volunteer_desk","Volunteer Desk","temporary_camp","facilities","others/designer_11_r2_c3.png",false],
    ["png_handicraft_fair","Handicraft Fair","handicraft_fair","culture","others/designer_11_r2_c4.png",false],
    ["png_kids_zone","Kids Zone","kids_zone","culture","others/designer_11_r2_c5.png",false],
    ["png_food_court","Food Court","food_court","food","others/designer_11_r3_c1.png",false],
    ["png_juice_stall","Juice Stall","juice_stall","food","others/designer_11_r3_c2.png",false],
    ["png_recycling","Recycling Point","recycling","facilities","others/designer_11_r3_c3.png",false],
    ["png_security_check","Security Check","security_check","facilities","others/designer_11_r3_c4.png",false],
    ["png_cctv","CCTV Point","cctv","facilities","others/designer_11_r3_c5.png",false],
    ["png_wifi","Wi-Fi Hotspot","wifi","facilities","others/designer_11_r4_c1.png",false],
    ["png_accessibility_help","Accessibility Help Desk","accessibility_help","facilities","others/designer_11_r4_c2.png",false],
    ["png_donation","Donation Box","donation","facilities","others/designer_11_r4_c3.png",false],
    ["png_media_zone","Media Zone","media_zone","culture","others/designer_11_r4_c4.png",false],
    ["png_emergency_alert","Emergency Alert Point","emergency_alert","health","others/designer_11_r4_c5.png",false],
    ["png_generator","Generator / Power Point","generator","facilities","others/designer_11_r5_c1.png",false],
    ["png_rain_shelter","Rain Shelter","rain_shelter","facilities","others/designer_11_r5_c2.png",false],
    ["png_bicycle_parking","Bicycle Parking","bicycle_parking","travel","others/designer_11_r5_c3.png",false],
    ["png_accessible_entry","Accessible Entry","accessible_entry","facilities","others/designer_11_r5_c4.png",false],
    ["png_eco_zone","Eco Zone","eco_zone","culture","others/designer_11_r5_c5.png",false],
    ["png_fire_service","Fire Service","fire_station","facilities","others/designer_12_r1_c1.png",false],
    ["png_lost_found","Lost & Found","lost_found","facilities","others/designer_12_r1_c2.png",false],
    ["png_information","Information Desk","helpdesk","facilities","others/designer_12_r1_c3.png",false],
    ["png_toilet","Public Toilet","toilet","facilities","others/designer_12_r1_c4.png",false],
    ["png_atm","ATM / Cash Point","atm","facilities","others/designer_12_r1_c5.png",false],
    ["png_rest_area","Rest Area","rest_area","facilities","others/designer_12_r2_c1.png",false],
    ["png_phone_charging","Phone Charging","charging","facilities","others/designer_12_r2_c2.png",false],
    ["png_entrance","Entrance","entry_gate","facilities","others/designer_12_r2_c3.png",false],
    ["png_exit","Exit","exit_gate","facilities","others/designer_12_r2_c4.png",false],
    ["png_queue","Queue Point","queue_point","facilities","others/designer_12_r2_c5.png",false],
    ["png_ticket_counter","Ticket Counter","ticket_counter","facilities","others/designer_12_r3_c1.png",false],
    ["png_hotel","Hotel / Guest House","hotel","facilities","others/designer_12_r3_c2.png",false],
    ["png_help_camp","Help Camp","help_camp","facilities","others/designer_12_r3_c3.png",false],
    ["png_petrol_pump","Petrol Pump","petrol","travel","others/designer_12_r3_c4.png",false],
    ["png_car_parking","Car Parking","parking","travel","others/designer_12_r3_c5.png",false],
    ["png_bike_parking","Motorbike Parking","bike_parking","travel","others/designer_12_r4_c1.png",false],
    ["png_bus_stop","Bus Stop","bus_stop","travel","others/designer_12_r4_c2.png",false],
    ["png_railway_station","Railway Station","rail_station","travel","others/designer_12_r4_c3.png",false],
    ["png_auto_stand","Auto / Taxi Stand","taxi","travel","others/designer_12_r4_c4.png",false],
    ["png_metro_station","Metro Station","metro","travel","others/designer_12_r4_c5.png",false],
    ["png_ferry","Ferry Ghat","ferry","travel","others/designer_12_r5_c1.png",false],
    ["png_bridge","Bridge","bridge","travel","others/designer_12_r5_c2.png",false],
    ["png_fair","Mela / Fair","mela","culture","others/designer_12_r5_c3.png",false],
    ["png_cultural_stage","Cultural Stage","activity","culture","others/designer_12_r5_c4.png",false],
    ["png_park","Park / Garden","park","culture","others/designer_12_r5_c5.png",false],
    ["png_scripture_alt","Sacred Scripture / Reading · Alternate artwork","scripture","temple","others/designer_13_r1_c1.png",true],
    ["png_hindu_temple_alt","Hindu Temple · Alternate artwork","temple","temple","others/designer_13_r1_c2.png",true],
    ["png_shiva_temple_alt","Shiva Temple · Alternate artwork","temple_shiva","temple","others/designer_13_r1_c3.png",true],
    ["png_kali_temple_alt","Kali Temple · Alternate artwork","temple_kali","temple","others/designer_13_r1_c4.png",true],
    ["png_durga_temple_alt","Durga Temple · Alternate artwork","temple_durga","temple","others/designer_13_r1_c5.png",true],
    ["png_krishna_temple_alt","Krishna Temple · Alternate artwork","temple_krishna","temple","others/designer_13_r2_c1.png",true],
    ["png_ganesh_temple_alt","Ganesh Temple · Alternate artwork","temple_ganesh","temple","others/designer_13_r2_c2.png",true],
    ["png_hanuman_temple_alt","Hanuman Temple · Alternate artwork","temple_hanuman","temple","others/designer_13_r2_c3.png",true],
    ["png_jain_temple_alt","Jain Temple · Alternate artwork","temple_jain","temple","others/designer_13_r2_c4.png",true],
    ["png_buddhist_stupa_alt","Buddhist Stupa · Alternate artwork","temple_buddhist","temple","others/designer_13_r2_c5.png",true],
    ["png_jagannath_temple_alt","Jagannath Temple · Alternate artwork","temple_jagannath","temple","others/designer_13_r3_c1.png",true],
    ["png_ram_temple_alt","Ram Temple · Alternate artwork","temple_ram","temple","others/designer_13_r3_c2.png",true],
    ["png_lakshmi_temple_alt","Lakshmi Temple · Alternate artwork","temple_lakshmi","temple","others/designer_13_r3_c3.png",true],
    ["png_heritage_site_alt","Heritage Shrine · Alternate artwork","temple_heritage","temple","others/designer_13_r3_c4.png",true],
    ["png_meditation_center_alt","Meditation Centre / Ashram · Alternate artwork","ashram","temple","others/designer_13_r3_c5.png",true],
    ["png_bengali_restaurant_alt","Bengali Restaurant · Alternate artwork","food","food","others/designer_13_r4_c1.png",true],
    ["png_food_stall_alt","Food Stall · Alternate artwork","streetfood","food","others/designer_13_r4_c2.png",true],
    ["png_ice_cream_alt","Ice Cream Shop · Alternate artwork","icecream","food","others/designer_13_r4_c3.png",true],
    ["png_tea_shop_alt","Tea / Coffee Shop · Alternate artwork","cafe","food","others/designer_13_r4_c4.png",true],
    ["png_sweet_shop_alt","Sweet Shop · Alternate artwork","sweetshop","food","others/designer_13_r4_c5.png",true],
    ["png_bakery_alt","Bakery · Alternate artwork","bakery","food","others/designer_13_r5_c1.png",true],
    ["png_fast_food_alt","Fast Food Outlet · Alternate artwork","fastfood","food","others/designer_13_r5_c2.png",true],
    ["png_bhog_alt","Bhog / Prasad · Alternate artwork","bhog","food","others/designer_13_r5_c3.png",true],
    ["png_restaurant_alt","Restaurant · Alternate artwork","restaurant","food","others/designer_13_r5_c4.png",true],
    ["png_grocery_alt","Grocery Shop · Alternate artwork","grocery","shop","others/designer_13_r5_c5.png",true],
    ["png_scripture","Sacred Scripture / Reading","scripture","temple","others/designer_14_r1_c1.png",false],
    ["png_hindu_temple","Hindu Temple","temple","temple","others/designer_14_r1_c2.png",false],
    ["png_shiva_temple","Shiva Temple","temple_shiva","temple","others/designer_14_r1_c3.png",false],
    ["png_kali_temple","Kali Temple","temple_kali","temple","others/designer_14_r1_c4.png",false],
    ["png_durga_temple","Durga Temple","temple_durga","temple","others/designer_14_r1_c5.png",false],
    ["png_krishna_temple","Krishna Temple","temple_krishna","temple","others/designer_14_r2_c1.png",false],
    ["png_ganesh_temple","Ganesh Temple","temple_ganesh","temple","others/designer_14_r2_c2.png",false],
    ["png_hanuman_temple","Hanuman Temple","temple_hanuman","temple","others/designer_14_r2_c3.png",false],
    ["png_jain_temple","Jain Temple","temple_jain","temple","others/designer_14_r2_c4.png",false],
    ["png_buddhist_stupa","Buddhist Stupa","temple_buddhist","temple","others/designer_14_r2_c5.png",false],
    ["png_jagannath_temple","Jagannath Temple","temple_jagannath","temple","others/designer_14_r3_c1.png",false],
    ["png_ram_temple","Ram Temple","temple_ram","temple","others/designer_14_r3_c2.png",false],
    ["png_lakshmi_temple","Lakshmi Temple","temple_lakshmi","temple","others/designer_14_r3_c3.png",false],
    ["png_heritage_site","Heritage Shrine","temple_heritage","temple","others/designer_14_r3_c4.png",false],
    ["png_meditation_center","Meditation Centre / Ashram","ashram","temple","others/designer_14_r3_c5.png",false],
    ["png_bengali_restaurant","Bengali Restaurant","food","food","others/designer_14_r4_c1.png",false],
    ["png_food_stall","Food Stall","streetfood","food","others/designer_14_r4_c2.png",false],
    ["png_ice_cream","Ice Cream Shop","icecream","food","others/designer_14_r4_c3.png",false],
    ["png_tea_shop","Tea / Coffee Shop","cafe","food","others/designer_14_r4_c4.png",false],
    ["png_sweet_shop","Sweet Shop","sweetshop","food","others/designer_14_r4_c5.png",false],
    ["png_bakery","Bakery","bakery","food","others/designer_14_r5_c1.png",false],
    ["png_fast_food","Fast Food Outlet","fastfood","food","others/designer_14_r5_c2.png",false],
    ["png_bhog","Bhog / Prasad","bhog","food","others/designer_14_r5_c3.png",false],
    ["png_restaurant","Restaurant","restaurant","food","others/designer_14_r5_c4.png",false],
    ["png_grocery","Grocery Shop","grocery","shop","others/designer_14_r5_c5.png",false],
    ["png_book_shop","Book Shop / Stall","bookstall","shop","others/designer_15_r1_c1.png",false],
    ["png_print_shop","Print / Xerox Shop","xerox","shop","others/designer_15_r1_c2.png",false],
    ["png_fish_market","Fish Market","fish_market","shop","others/designer_15_r1_c3.png",false],
    ["png_vegetable_market","Vegetable Market","fruitshop","shop","others/designer_15_r1_c4.png",false],
    ["png_bazaar","Local Bazaar","market","shop","others/designer_15_r1_c5.png",false],
    ["png_supermarket","Supermarket","supermarket","shop","others/designer_15_r2_c1.png",false],
    ["png_shopping_mall","Shopping Mall","mall","shop","others/designer_15_r2_c2.png",false],
    ["png_general_shop","General Shop","department_store","shop","others/designer_15_r2_c3.png",false],
    ["png_clothing_shop","Clothing / Saree Shop","clothes","shop","others/designer_15_r2_c4.png",false],
    ["png_jewellery_shop","Jewellery Shop","jewellery","shop","others/designer_15_r2_c5.png",false],
    ["png_shoe_shop","Footwear Shop","footwear","shop","others/designer_15_r3_c1.png",false],
    ["png_electronics_shop","Electronics Shop","electronics","shop","others/designer_15_r3_c2.png",false],
    ["png_puja_shop","Puja Samagri Shop","puja_shop","shop","others/designer_15_r3_c3.png",false],
    ["png_flower_shop","Flower Shop","flower_shop","shop","others/designer_15_r3_c4.png",false],
    ["png_gift_shop","Gift Shop","gift_shop","shop","others/designer_15_r3_c5.png",false],
    ["png_camera_shop","Camera Shop","camera_shop","shop","others/designer_15_r4_c1.png",false],
    ["png_mobile_shop","Mobile Shop","mobile_shop","shop","others/designer_15_r4_c2.png",false],
    ["png_stationery","Stationery","stationery","shop","others/designer_15_r4_c3.png",false],
    ["png_pharmacy","Pharmacy / Medical Shop","medical","health","others/designer_15_r4_c4.png",false],
    ["png_hospital","Hospital","hospital","health","others/designer_15_r4_c5.png",false],
    ["png_clinic","Doctor / Clinic","clinic","health","others/designer_15_r5_c1.png",false],
    ["png_first_aid","First Aid Booth","first_aid","health","others/designer_15_r5_c2.png",false],
    ["png_ambulance","Ambulance Point","ambulance","health","others/designer_15_r5_c3.png",false],
    ["png_drinking_water","Drinking Water","water","facilities","others/designer_15_r5_c4.png",false],
    ["png_police","Police Assistance","police","facilities","others/designer_15_r5_c5.png",false]
  ].map(([id,name,category,group,src,alternate])=>({id,name,category,group,src,alternate}));
  const avatars = [...pngAvatars,...legacyAvatars];
  const byId = new Map(avatars.map(a=>[a.id,a]));
  const frameById = new Map(frames.map(a=>[a.id,a]));
  const markerById = new Map(pngMarkers.map(a=>[a.id,a]));
  const markerDefaults = new Map(pngMarkers.filter(a=>!a.alternate).map(a=>[a.category,a]));
  function imageTag(src,cls){return '<img class="'+cls+'" src="./'+src+'" alt="" decoding="async" loading="lazy" draggable="false">';}
  function frameImage(id){const frame=frameById.get(id);return frame?imageTag(frame.src,'puja-frame-image'):'';}
  function avatarCollection(a){return (a.src?'png-':'')+a.id.split(':')[1];}

  const old = {'🪔':'diya','🌺':'flower','🌸':'lotus','🐚':'shankha','🦚':'peacock','🐯':'tiger','🦉':'owl','🌙':'moon','⭐':'sun','🎨':'alpana','🧭':'chakra','👤':'diya'};
  function glyph(key, cls='puja-glyph'){
    const p=art[Object.hasOwn(art,key)?key:'pin'];
    return '<svg class="'+cls+'" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="'+p+'"/></svg>';
  }
  function emblem(value){
    const png=byId.get(value);
    if(png?.src)return '<span class="puja-emblem puja-png-emblem">'+imageTag(png.src,'puja-avatar-image')+'</span>';
    const a=png || {motif:Object.hasOwn(old,value)?old[value]:'diya',color:'#ffd1a0',bg:'#772e33',tier:'Alpona'};
    return '<span class="puja-emblem puja-emblem-'+a.tier.toLowerCase()+'" style="--em-ink:'+a.color+';--em-bg:'+a.bg+'">'+glyph(a.motif)+'</span>';
  }
  // Category IDs are stable, while the artwork may be upgraded without changing data.
  const existing = {pandal:'diya',pandal_durga:'durga',pandal_kali:'kali',temple:'temple',pandal_saraswati:'veena',pandal_laxmi:'lotus',pandal_ratha:'chariot',pandal_ganesh:'ganesha',pandal_shiva:'trishul',pandal_jagaddhatri:'lion',pandal_kartik:'peacock',pandal_vishwakarma:'gear',bonedi:'gate',food:'food',streetfood:'stall',mela:'wheel',medical:'pill',grocery:'grocery',activity:'stage',icecream:'icecream',bookstall:'book',xerox:'printer',other:'pin'};
  const extras = [
    ['pandal_krishna','Janmashtami / Krishna Puja','krishna','puja'],['pandal_radha','Radha Krishna Puja','flute','puja'],['pandal_ram','Ram Navami','ram','puja'],['pandal_hanuman','Hanuman Puja','hanuman','puja'],['pandal_chhath','Chhath Puja','sun','puja'],['pandal_mansa','Manasa Puja','serpent','puja'],['pandal_shitala','Shitala Puja','kalash','puja'],['pandal_annapurna','Annapurna Puja','food','puja'],['pandal_satyanarayan','Satyanarayan Puja','shankha','puja'],['pandal_jagannath','Jagannath Puja','jagannath','puja'],['pandal_dol','Dol Jatra / Holi','flower','puja'],['pandal_bipattarini','Bipattarini Puja','diya','puja'],['pandal_tara','Tara Puja','lotus','puja'],['pandal_ganga','Ganga Puja','water','puja'],['pandal_brahma','Brahma Puja','book','puja'],
    ['temple_shiva','Shiva Temple','shiva','temple'],['temple_kali','Kali Temple','kali','temple'],['temple_durga','Durga Temple','durga','temple'],['temple_krishna','Krishna Temple','krishna','temple'],['temple_ganesh','Ganesh Temple','ganesha','temple'],['temple_hanuman','Hanuman Temple','hanuman','temple'],['temple_jain','Jain Temple','temple','temple'],['temple_buddhist','Buddhist Monastery','wheel','temple'],['temple_jagannath','Jagannath Temple','jagannath','temple'],['temple_ram','Ram Temple','ram','temple'],['temple_lakshmi','Lakshmi Temple','lakshmi','temple'],['temple_heritage','Heritage Shrine','gate','temple'],['ashram','Ashram','om','temple'],
    ['cafe','Tea / Coffee Shop','cup','food'],['sweetshop','Sweet Shop / Mishti','sweet','food'],['bakery','Bakery','bread','food'],['fish_market','Fish Market','fish','shop'],['fastfood','Fast Food Outlet','food','food'],['bhog','Bhog / Prasad Distribution','kalash','food'],['water','Drinking Water Point','water','facilities'],['restaurant','Restaurant / Dining','food','food'],['fruitshop','Fruit and Vegetable Shop','leaf','shop'],['market','Local Market / Bazaar','market','shop'],['supermarket','Supermarket','cart','shop'],['mall','Shopping Mall','market','shop'],['department_store','Department Store','bag','shop'],['clothes','Clothing / Saree Shop','clothes','shop'],['jewellery','Jewellery Shop','jewels','shop'],['footwear','Footwear Shop','shoe','shop'],['electronics','Electronics Shop','phone','shop'],['puja_shop','Puja Samagri Shop','bell','shop'],['flower_shop','Flower Shop','flower','shop'],['gift_shop','Gift / Souvenir Shop','bag','shop'],['camera_shop','Camera Shop','camera','shop'],['mobile_shop','Mobile Shop','phone','shop'],['stationery','Stationery Shop','book','shop'],
    ['hospital','Hospital','hospital','health'],['clinic','Doctor / Clinic','medical','health'],['first_aid','First Aid Booth','medical','health'],['ambulance','Ambulance Point','ambulance','health'],['police','Police Assistance','shield','facilities'],['fire_station','Fire Service','fire','facilities'],['lost_found','Lost & Found','info','facilities'],['helpdesk','Information Desk','info','facilities'],['toilet','Public Toilet','toilet','facilities'],['atm','ATM / Cash Point','atm','facilities'],['rest_area','Rest Area','bed','facilities'],['charging','Charging Point','charging','facilities'],['petrol','Fuel Station','fuel','travel'],['parking','Parking','parking','travel'],['bike_parking','Bike Parking','bike','travel'],['bus_stop','Bus Stop','bus','travel'],['rail_station','Railway Station','train','travel'],['taxi','Taxi / Auto Stand','car','travel'],['metro','Metro Station','train','travel'],['ferry','Ferry Ghat','boat','travel'],['bridge','Bridge','bridge','travel'],['entry_gate','Entry Gate','gate','facilities'],['exit_gate','Exit Gate','gate','facilities'],['queue_point','Queue Point','clock','facilities'],['ticket_counter','Ticket Counter','ticket','facilities'],['hotel','Hotel / Guest House','bed','facilities'],['park','Park / Garden','park','culture'],['theme_pandal','Festival Art Installation','alpana','culture'],['music_stage','Music Stage','music','culture'],['photo_point','Photo Spot','camera','culture'],['exhibition','Art Exhibition','photo','culture'],['temporary_camp','Volunteer Camp','tent','facilities'],['dhak_stage','Dhak Performance','dhak','culture'],['immersion_ghat','Visarjan Ghat','boat','culture']
  ];
  // A flute is a small, purpose-drawn companion glyph.
  art.flute='M4 35 L40 5 44 10 8 40Z M15 29 L18 31 M22 23 L25 25 M29 17 L32 19 M36 11 L39 13';
  const knownCategories=new Set([...Object.keys(existing),...extras.map(x=>x[0])]);
  for(const m of pngMarkers){
    if(!knownCategories.has(m.category)){extras.push([m.category,m.name,'pin',m.group]);knownCategories.add(m.category);}
  }
  const markerKeys=new Map(Object.entries(existing));
  extras.forEach(([id,,key])=>markerKeys.set(id,key));
  const groupColors={puja:'#ab342b',temple:'#a06525',food:'#b8581c',shop:'#187867',health:'#b82b43',facilities:'#475d9b',travel:'#28738a',culture:'#87488d'};
  function marker(category, value){
    const custom=typeof value==='string' && value.startsWith('art:') ? value.slice(4) : '';
    const explicit=markerById.get(custom);
    if(explicit)return imageTag(explicit.src,'puja-marker-image');
    const previous=markerKeys.get(category)||'pin';
    // Existing saved category-default SVG values upgrade automatically; distinct custom SVGs stay intact.
    const png=(!custom||custom===previous||!Object.hasOwn(art,custom))?markerDefaults.get(category):null;
    return png?imageTag(png.src,'puja-marker-image'):glyph(Object.hasOwn(art,custom)?custom:previous);
  }
  function markerValue(category){return 'art:'+(markerDefaults.get(category)?.id||markerKeys.get(category)||'pin');}
  function safePhoto(value){
    if(typeof value!=='string')return false;
    if(value.length<=52000 && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(value))return true;
    try{const u=new URL(value);return value.length<=1024&&u.protocol==='https:'&&/^lh[0-9]+\.googleusercontent\.com$/.test(u.hostname)&&!u.username&&!u.password&&!u.port;}catch{return false;}
  }
  root.PujaArt=Object.freeze({avatars,tiers,byId,motifs,extras,existing,groupColors,marker,glyph,emblem,markerValue,safePhoto,pngAvatars,legacyAvatars,frames,frameById,frameImage,avatarCollection,pngMarkers,markerById,markerDefaults,keys:[...markerById.keys(),...Object.keys(art)]});
})(typeof window!=='undefined'?window:globalThis);

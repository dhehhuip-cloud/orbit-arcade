UPDATE orbit_veins
SET hp=0, ready=0, miner=NULL
WHERE scope LIKE '%:mine' AND tier IN (7,8,9);

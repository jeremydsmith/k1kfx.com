/* K1KFX Globe: shared geography helpers (used by /globe/ and tools/wavelog-sync).
   Grid squares, distances, callsign → country, state and country centres.
   Locations here are rough "middle of the place" points used only when a
   contact has no grid square of its own. */
(function (root) {
  "use strict";

  // ── grid squares ──
  function gridToLatLon(g) {
    g = String(g || "").trim().toUpperCase();
    if (!/^[A-R]{2}\d{2}/.test(g)) return null;
    var lon = (g.charCodeAt(0) - 65) * 20 - 180, lat = (g.charCodeAt(1) - 65) * 10 - 90;
    lon += +g[2] * 2; lat += +g[3];
    if (/^[A-R]{2}\d{2}[A-X]{2}/.test(g)) { lon += (g.charCodeAt(4) - 65) / 12 + 1 / 24; lat += (g.charCodeAt(5) - 65) / 24 + 1 / 48; }
    else { lon += 1; lat += 0.5; }
    return [round(lat), round(lon)];
  }
  function latLonToGrid(lat, lon, len) {
    lon = Math.max(-180, Math.min(179.9999, lon)) + 180;
    lat = Math.max(-90, Math.min(89.9999, lat)) + 90;
    var g = String.fromCharCode(65 + Math.floor(lon / 20), 65 + Math.floor(lat / 10));
    g += Math.floor((lon % 20) / 2) + "" + Math.floor(lat % 10);
    if ((len || 4) >= 6) g += String.fromCharCode(97 + Math.floor((lon % 2) * 12), 97 + Math.floor((lat % 1) * 24));
    return g;
  }
  function grid4(g) {
    g = String(g || "").trim().toUpperCase();
    return /^[A-R]{2}\d{2}/.test(g) ? g.slice(0, 4) : "";
  }
  // Six characters (about 3 × 4 miles) when the log has them, else four. Never more than six.
  function grid6(g) {
    var s = String(g || "").trim();
    if (/^[A-R]{2}\d{2}[A-X]{2}/i.test(s)) return s.slice(0, 2).toUpperCase() + s.slice(2, 4) + s.slice(4, 6).toLowerCase();
    return grid4(s);
  }
  // Size of a grid square in degrees: [lat, lon].
  function gridSize(g) { return String(g || "").length >= 6 ? [1 / 24, 1 / 12] : [1, 2]; }
  function round(x) { return Math.round(x * 1000) / 1000; }
  function distKm(a, b) {
    var r = Math.PI / 180, la1 = a[0] * r, la2 = b[0] * r, dla = la2 - la1, dlo = (b[1] - a[1]) * r;
    var h = Math.pow(Math.sin(dla / 2), 2) + Math.cos(la1) * Math.cos(la2) * Math.pow(Math.sin(dlo / 2), 2);
    return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  var KM_PER_MI = 1.609344;

  // ── US states and Canadian provinces (population-weighted middles) ──
  var STATES = {
    AL: [32.8, -86.8, "Alabama"], AK: [61.4, -149.5, "Alaska"], AZ: [33.7, -111.9, "Arizona"], AR: [34.9, -92.4, "Arkansas"],
    CA: [36.2, -119.6, "California"], CO: [39.4, -105.3, "Colorado"], CT: [41.6, -72.7, "Connecticut"], DE: [39.0, -75.5, "Delaware"],
    DC: [38.9, -77.0, "District of Columbia"], FL: [28.0, -81.8, "Florida"], GA: [33.3, -83.9, "Georgia"], HI: [21.3, -157.8, "Hawaii"],
    ID: [43.9, -115.8, "Idaho"], IL: [41.0, -88.6, "Illinois"], IN: [39.9, -86.3, "Indiana"], IA: [42.0, -93.2, "Iowa"],
    KS: [38.5, -97.0, "Kansas"], KY: [37.8, -85.3, "Kentucky"], LA: [30.7, -91.5, "Louisiana"], ME: [44.4, -69.6, "Maine"],
    MD: [39.1, -76.8, "Maryland"], MA: [42.3, -71.6, "Massachusetts"], MI: [42.9, -84.6, "Michigan"], MN: [45.3, -93.6, "Minnesota"],
    MS: [32.5, -89.6, "Mississippi"], MO: [38.4, -92.2, "Missouri"], MT: [46.5, -110.0, "Montana"], NE: [41.0, -97.5, "Nebraska"],
    NV: [37.2, -116.0, "Nevada"], NH: [43.2, -71.5, "New Hampshire"], NJ: [40.4, -74.4, "New Jersey"], NM: [34.6, -106.3, "New Mexico"],
    NY: [41.9, -74.6, "New York"], NC: [35.6, -79.4, "North Carolina"], ND: [47.4, -99.4, "North Dakota"], OH: [40.5, -82.7, "Ohio"],
    OK: [35.6, -96.9, "Oklahoma"], OR: [44.7, -122.6, "Oregon"], PA: [40.5, -77.0, "Pennsylvania"], RI: [41.8, -71.5, "Rhode Island"],
    SC: [34.0, -81.0, "South Carolina"], SD: [44.0, -99.0, "South Dakota"], TN: [35.8, -86.4, "Tennessee"], TX: [31.0, -97.4, "Texas"],
    UT: [40.4, -111.9, "Utah"], VT: [44.1, -72.8, "Vermont"], VA: [37.8, -77.8, "Virginia"], WA: [47.3, -121.6, "Washington"],
    WV: [38.6, -80.9, "West Virginia"], WI: [43.7, -89.0, "Wisconsin"], WY: [42.8, -106.8, "Wyoming"],
    AB: [52.3, -113.8, "Alberta"], BC: [49.6, -122.6, "British Columbia"], MB: [50.3, -97.7, "Manitoba"], NB: [46.0, -65.9, "New Brunswick"],
    NL: [48.2, -54.8, "Newfoundland and Labrador"], NS: [44.9, -63.6, "Nova Scotia"], NT: [62.5, -114.4, "Northwest Territories"],
    NU: [63.7, -68.5, "Nunavut"], ON: [44.0, -79.6, "Ontario"], PE: [46.3, -63.2, "Prince Edward Island"], QC: [46.4, -72.6, "Quebec"],
    SK: [51.3, -105.6, "Saskatchewan"], YT: [60.7, -135.1, "Yukon"]
  };
  var CA_PROV = { AB: 1, BC: 1, MB: 1, NB: 1, NL: 1, NS: 1, NT: 1, NU: 1, ON: 1, PE: 1, QC: 1, SK: 1, YT: 1 };

  // ── countries: name | ADIF DXCC number | lat | lon | callsign prefixes ──
  var ENT = [
    "United States|291|39.5|-95.5|K N W AA AB AC AD AE AF AG AI AJ AK",
    "Alaska|6|61.4|-149.5|AL KL NL WL",
    "Hawaii|110|21.3|-157.8|AH6 AH7 KH6 KH7 NH6 NH7 WH6 WH7",
    "Puerto Rico|202|18.3|-66.4|KP3 KP4 NP3 NP4 WP3 WP4",
    "US Virgin Islands|285|18.3|-64.9|KP2 NP2 WP2",
    "Guam|103|13.4|144.8|AH2 KH2 NH2 WH2",
    "Northern Mariana Islands|166|15.2|145.8|AH0 KH0 NH0 WH0",
    "American Samoa|9|-14.3|-170.7|AH8 KH8 NH8 WH8",
    "Canada|1|45.5|-77.0|VA VB VC VD VE VF VG VO VX VY CF CG CH CI CJ CK CY CZ XJ XK XL XM XN XO",
    "Mexico|50|20.5|-100.5|XA XB XC XD XE XF XG XH XI 4A 4B 4C 6D 6E 6F 6G 6H 6I 6J",
    "England|223|52.5|-1.5|G M 2E",
    "Wales|294|52.3|-3.6|GW MW 2W GC MC",
    "Scotland|279|56.2|-4.0|GM MM 2M GS MS",
    "Northern Ireland|265|54.6|-6.5|GI MI 2I GN MN",
    "Isle of Man|114|54.2|-4.5|GD MD 2D GT MT",
    "Jersey|122|49.2|-2.1|GJ MJ 2J GH MH",
    "Guernsey|106|49.45|-2.6|GU MU 2U GP MP",
    "Ireland|245|53.3|-7.7|EI EJ",
    // TO and TX are used for many French overseas places, so they aren't guessed from the prefix.
    "France|227|46.8|2.4|F TM TK TP TQ TV TW",
    "Germany|230|51.0|9.5|DA DB DC DD DE DF DG DH DI DJ DK DL DM DN DO DP DQ DR",
    "Spain|281|40.3|-3.7|EA EB EC ED EE EF EG EH AM AN AO",
    "Balearic Islands|21|39.6|3.0|EA6 EB6 EC6 ED6 EE6 EF6 EG6 EH6",
    "Canary Islands|29|28.3|-15.8|EA8 EB8 EC8 ED8 EE8 EF8 EG8 EH8",
    "Ceuta and Melilla|32|35.6|-4.2|EA9 EB9 EC9 ED9 EE9 EF9 EG9 EH9",
    "Portugal|272|39.6|-8.4|CT CQ CR CS",
    "Madeira|256|32.7|-16.9|CT3 CQ3 CR3 CS3 CQ9",
    "Azores|149|38.0|-26.0|CU CQ8 CR8",
    "Italy|248|42.5|12.5|I",
    "Sardinia|225|40.1|9.0|IS0 IM0 IW0U IW0V IW0W IW0X",
    "Netherlands|263|52.2|5.3|PA PB PC PD PE PF PG PH PI",
    "Belgium|209|50.7|4.5|ON OO OP OQ OR OS OT",
    "Luxembourg|254|49.7|6.1|LX",
    "Switzerland|287|46.9|8.2|HB HE",
    "Liechtenstein|251|47.15|9.55|HB0 HE0",
    "Austria|206|47.6|14.1|OE",
    "Czech Republic|503|49.8|15.5|OK OL",
    "Slovakia|504|48.7|19.5|OM",
    "Poland|269|52.1|19.4|SP SN SO SQ SR 3Z HF",
    "Hungary|239|47.2|19.4|HA HG",
    "Romania|275|45.9|24.9|YO YP YQ YR",
    "Bulgaria|212|42.7|25.3|LZ",
    "Greece|236|38.5|23.3|SV SW SX SY SZ J4",
    "Crete|40|35.2|24.9|SV9 SW9 SX9 SY9 SZ9 J49",
    "Turkey|390|39.5|32.8|TA TB TC YM",
    "Denmark|221|56.0|9.3|OZ OU OV OW 5P 5Q",
    "Faroe Islands|222|62.0|-6.8|OY",
    "Greenland|237|64.2|-51.7|OX XP",
    "Norway|266|60.5|9.0|LA LB LC LD LE LF LG LH LI LJ LK LL LM LN",
    "Svalbard|259|78.2|15.6|JW",
    "Sweden|284|59.3|15.5|SA SB SC SD SE SF SG SH SI SJ SK SL SM 7S 8S",
    "Finland|224|61.5|25.0|OH OF OG OI",
    "Aland Islands|5|60.2|20.0|OH0 OF0 OG0 OI0",
    "Iceland|242|64.6|-20.0|TF",
    "European Russia|54|55.75|37.6|R UA UB UC UD UE UF UG UH UI",
    "Asiatic Russia|15|55.0|82.9|",
    "Kaliningrad|126|54.7|20.5|",
    "Ukraine|288|49.0|31.3|UR US UT UU UV UW UX UY UZ EM EN EO",
    "Belarus|27|53.7|27.9|EU EV EW",
    "Estonia|52|58.7|25.0|ES",
    "Latvia|145|56.9|24.6|YL",
    "Lithuania|146|55.3|23.9|LY",
    "Moldova|179|47.0|28.8|ER",
    "Croatia|497|45.4|16.0|9A",
    "Slovenia|499|46.1|14.8|S5",
    "Bosnia-Herzegovina|501|44.0|17.8|E7",
    "Serbia|296|44.0|20.9|YT YU",
    "Montenegro|514|42.7|19.3|4O",
    "North Macedonia|502|41.6|21.7|Z3",
    "Albania|7|41.2|20.0|ZA",
    "Kosovo|522|42.6|20.9|Z6",
    "Malta|257|35.9|14.4|9H",
    "Cyprus|215|35.1|33.4|5B C4 H2 P3",
    "Monaco|260|43.74|7.42|3A",
    "Andorra|203|42.5|1.5|C3",
    "San Marino|278|43.94|12.46|T7",
    "Vatican|295|41.9|12.45|HV",
    "Gibraltar|233|36.14|-5.35|ZB ZG",
    "Japan|339|35.7|139.0|JA JE JF JG JH JI JJ JK JL JM JN JO JP JQ JR JS 7J 7K 7L 7M 7N 8J 8K 8L 8M 8N",
    "South Korea|137|37.0|127.5|HL DS DT 6K 6L 6M 6N",
    "China|318|33.0|113.0|BA BB BC BD BE BF BG BH BI BJ BK BL BT BY BZ",
    "Taiwan|386|23.8|121.0|BM BN BO BP BQ BU BV BW BX",
    "Hong Kong|321|22.3|114.2|VR2 VR",
    "Macao|152|22.2|113.55|XX9",
    "Philippines|375|14.6|121.0|DU DV DW DX DY DZ 4D 4E 4F 4G 4H 4I",
    "Indonesia|327|-6.2|106.8|YB YC YD YE YF YG YH 7A 7B 7C 7D 7E 7F 7G 7H 7I 8A 8B 8C 8D 8E 8F 8G 8H 8I PK PL PM PN PO",
    "West Malaysia|299|3.1|101.7|9M2 9M4 9W2 9W4",
    "East Malaysia|46|3.0|113.0|9M6 9M8 9W6 9W8",
    "Singapore|381|1.35|103.8|9V S6",
    "Thailand|387|13.8|100.5|HS E2",
    "Vietnam|293|16.0|107.0|XV 3W",
    "India|324|21.0|78.0|VU AT AU AV AW 8T 8U 8V 8W 8X 8Y",
    "Sri Lanka|315|7.5|80.7|4S",
    "Pakistan|372|30.0|70.0|AP AQ AR AS 6P 6Q 6R 6S",
    "Israel|336|32.0|34.9|4X 4Z",
    "Saudi Arabia|378|24.0|45.0|HZ 7Z 8Z",
    "United Arab Emirates|391|24.4|54.4|A6",
    "Qatar|376|25.3|51.5|A7",
    "Kuwait|348|29.3|47.9|9K",
    "Oman|370|23.6|58.4|A4",
    "Bahrain|304|26.1|50.5|A9",
    "Jordan|342|31.9|35.9|JY",
    "Lebanon|354|33.9|35.8|OD",
    "Kazakhstan|130|48.0|67.0|UN UO UP UQ",
    "Mongolia|363|47.9|106.9|JT JU JV",
    "Australia|150|-32.0|146.0|VK AX VH VI VJ VL VM VN VZ",
    "New Zealand|170|-39.3|175.6|ZL ZK ZM",
    "Fiji|176|-17.8|178.0|3D2",
    "French Polynesia|175|-17.6|-149.5|FO",
    "New Caledonia|162|-21.5|165.5|FK",
    "Brazil|108|-19.0|-46.0|PY PP PQ PR PS PT PU PV PW PX ZV ZW ZX ZY ZZ",
    "Argentina|100|-34.6|-60.0|LU LO LP LQ LR LS LT LV LW AY AZ L2 L3 L4 L5 L6 L7 L8 L9",
    "Chile|112|-33.5|-70.7|CE CA CB CC CD XQ XR 3G",
    "Peru|136|-10.0|-76.0|OA OB OC 4T",
    "Colombia|116|4.6|-74.1|HK HJ 5J 5K",
    "Venezuela|148|9.0|-66.5|YV YW YX YY 4M",
    "Ecuador|120|-1.5|-78.5|HC HD",
    "Galapagos Islands|71|-0.7|-90.3|HC8 HD8",
    "Bolivia|104|-16.5|-65.0|CP",
    "Paraguay|132|-25.3|-57.6|ZP",
    "Uruguay|144|-34.0|-56.0|CX CV CW",
    "Guyana|129|6.8|-58.2|8R",
    "Suriname|140|5.8|-55.2|PZ",
    "French Guiana|63|4.9|-52.3|FY",
    "Costa Rica|308|9.9|-84.1|TI TE",
    "Panama|88|9.0|-79.5|HP HO H3 H8 H9 3E 3F",
    "Nicaragua|86|12.9|-85.2|YN H6 H7 HT",
    "Honduras|80|14.8|-87.0|HR HQ",
    "Guatemala|76|14.8|-90.5|TG TD",
    "El Salvador|74|13.7|-89.0|YS HU",
    "Belize|66|17.2|-88.6|V3",
    "Cuba|70|22.0|-79.5|CO CL CM T4",
    "Dominican Republic|72|18.8|-70.2|HI",
    "Haiti|78|18.9|-72.5|HH 4V",
    "Jamaica|82|18.1|-77.3|6Y",
    "Bahamas|60|25.0|-77.4|C6",
    "Bermuda|64|32.3|-64.8|VP9",
    "British Virgin Islands|65|18.43|-64.6|VP2V",
    "Anguilla|12|18.22|-63.05|VP2E",
    "Montserrat|96|16.74|-62.19|VP2M",
    "Curacao|517|12.17|-68.98|PJ2",
    "Bonaire|520|12.15|-68.27|PJ4",
    "Aruba|91|12.52|-69.97|P4",
    "Sint Maarten|518|18.03|-63.07|PJ7",
    "Saint Martin|213|18.07|-63.08|FS",
    "Saint Barthelemy|516|17.9|-62.83|FJ",
    "Guadeloupe|79|16.2|-61.55|FG",
    "Martinique|84|14.65|-61.0|FM",
    "Grenada|77|12.1|-61.7|J3",
    "Saint Lucia|97|13.9|-60.97|J6",
    "Dominica|95|15.4|-61.35|J7",
    "Saint Vincent|98|13.25|-61.2|J8",
    "Antigua and Barbuda|94|17.1|-61.8|V2",
    "Saint Kitts and Nevis|249|17.3|-62.7|V4",
    "Barbados|62|13.1|-59.6|8P",
    "Trinidad and Tobago|90|10.5|-61.3|9Y 9Z",
    "Turks and Caicos|89|21.7|-71.8|VP5",
    "Cayman Islands|69|19.3|-81.3|ZF",
    "Angola|401|-11.2|17.9|D2 D3",
    "Madagascar|438|-18.9|47.5|5R 5S 6X",
    "South Africa|462|-28.5|26.0|ZS ZR ZT ZU",
    "Egypt|478|30.0|31.2|SU SS 6A 6B",
    "Morocco|446|33.6|-6.8|CN 5C 5D 5E 5F 5G",
    "Kenya|430|-1.3|36.8|5Z 5Y",
    "Nigeria|450|9.1|7.5|5N 5O",
    "Ghana|424|5.6|-0.2|9G",
    "Senegal|456|14.7|-17.4|6W 6V",
    "Cape Verde|409|15.0|-23.6|D4",
    "Namibia|464|-22.6|17.1|V5",
    "Botswana|402|-24.6|25.9|A2 8O",
    "Zimbabwe|452|-17.8|31.0|Z2",
    "Zambia|482|-15.4|28.3|9J 9I",
    "Tanzania|470|-6.8|39.3|5H 5I",
    "Uganda|286|0.3|32.6|5X",
    "Ethiopia|53|9.0|38.7|ET 9E 9F",
    "Tunisia|474|35.8|9.8|3V TS",
    "Algeria|400|36.7|3.1|7X 7R 7T 7U 7V 7W 7Y",
    "Reunion|453|-21.1|55.5|FR",
    "Mauritius|165|-20.2|57.5|3B8",
    "Ascension Island|205|-7.95|-14.4|ZD8",
    "Saint Helena|250|-15.95|-5.7|ZD7",
    "Antarctica|13|-77.8|166.7|CE9",
    "Falkland Islands|141|-51.7|-58.8|VP8",
    "Sovereign Military Order of Malta|246|41.9|12.48|1A",
    "Rodrigues Island|207|-19.7|63.4|3B9",
    "Equatorial Guinea|49|3.75|8.78|3C",
    "Eswatini|468|-26.3|31.1|3DA",
    "Guinea|107|10.0|-12.5|3X",
    "Bouvet Island|24|-54.4|3.4|3Y",
    "Azerbaijan|18|40.4|49.9|4J 4K",
    "Georgia (country)|75|41.7|44.8|4L",
    "ITU Headquarters|117|46.2|6.14|4U1",
    "United Nations Headquarters|289|40.75|-73.97|4U1U",
    "Timor-Leste|511|-8.56|125.6|4W",
    "Libya|436|32.4|13.2|5A",
    "Mauritania|444|18.1|-15.95|5T",
    "Niger|187|13.5|2.1|5U",
    "Togo|483|6.13|1.22|5V",
    "Samoa|190|-13.83|-171.8|5W",
    "Somalia|232|2.05|45.3|6O T5",
    "Yemen|492|15.35|44.2|7O",
    "Lesotho|432|-29.3|27.5|7P",
    "Malawi|440|-13.97|33.8|7Q",
    "Maldives|159|4.17|73.5|8Q",
    "Sierra Leone|458|8.6|-12.0|9L",
    "Nepal|369|27.7|85.3|9N",
    "DR Congo|414|-4.3|15.3|9O 9P 9Q 9R 9S 9T",
    "Burundi|404|-3.38|29.36|9U",
    "Rwanda|454|-1.95|30.06|9X",
    "Tonga|160|-21.14|-175.2|A3",
    "Bhutan|306|27.47|89.64|A5",
    "Nauru|157|-0.53|166.92|C2",
    "Gambia|422|13.45|-16.58|C5",
    "Mozambique|181|-25.97|32.58|C8 C9",
    "Comoros|411|-11.7|43.26|D6",
    "Eritrea|51|15.33|38.93|E3",
    "Palestine|510|31.9|35.2|E4",
    "Cook Islands|234|-21.2|-159.78|E5",
    "Niue|188|-19.05|-169.92|E6",
    "Armenia|14|40.18|44.51|EK",
    "Liberia|434|6.3|-10.8|EL A8 5L 5M",
    "Iran|330|35.7|51.4|EP EQ 9B 9C 9D",
    "Kyrgyzstan|135|42.87|74.6|EX",
    "Tajikistan|262|38.56|68.77|EY",
    "Turkmenistan|280|37.95|58.38|EZ",
    "Solomon Islands|185|-9.43|159.95|H4",
    "Temotu|507|-10.7|165.8|H40",
    "Djibouti|382|11.6|42.6|J2",
    "Guinea-Bissau|109|11.86|-15.6|J5",
    "Ogasawara|192|27.09|142.19|JD1",
    "Jan Mayen|118|70.98|-8.5|JX",
    "Market Reef|167|60.3|19.13|OJ0",
    "Papua New Guinea|163|-9.44|147.18|P2",
    "North Korea|344|39.03|125.75|P5",
    "Saba and Sint Eustatius|519|17.5|-62.98|PJ5 PJ6",
    "Western Sahara|302|27.15|-13.2|S0",
    "Bangladesh|305|23.8|90.4|S2 S3",
    "Seychelles|379|-4.62|55.45|S7",
    "Sao Tome and Principe|219|0.33|6.73|S9",
    "Sudan|466|15.6|32.53|ST 6T",
    "Tuvalu|282|-8.52|179.2|T2",
    "Western Kiribati|301|1.33|172.98|T30",
    "Central Kiribati|31|-2.8|-171.7|T31",
    "Eastern Kiribati|48|1.87|-157.4|T32",
    "Banaba Island|490|-0.86|169.54|T33",
    "Palau|22|7.5|134.62|T8",
    "Cameroon|406|3.85|11.5|TJ",
    "Central African Republic|408|4.39|18.56|TL",
    "Republic of the Congo|412|-4.27|15.27|TN",
    "Gabon|420|0.39|9.45|TR",
    "Chad|410|12.13|15.05|TT",
    "Cote d'Ivoire|428|5.35|-4.0|TU",
    "Benin|416|6.37|2.43|TY",
    "Mali|442|12.64|-8.0|TZ",
    "Uzbekistan|292|41.3|69.24|UJ UK UL UM",
    "Micronesia|173|6.92|158.16|V6",
    "Marshall Islands|168|7.09|171.38|V7",
    "Brunei|345|4.9|114.94|V8",
    "Pitcairn Island|172|-25.07|-130.1|VP6",
    "Chagos Islands|33|-7.3|72.41|VQ9",
    "Burkina Faso|480|12.37|-1.53|XT",
    "Cambodia|312|11.56|104.92|XU",
    "Laos|143|17.97|102.6|XW",
    "Myanmar|309|16.87|96.2|XZ",
    "Afghanistan|3|34.53|69.17|YA T6",
    "Iraq|333|33.31|44.36|YI",
    "Vanuatu|158|-17.73|168.32|YJ",
    "Syria|384|33.51|36.29|YK",
    "South Sudan|521|4.85|31.58|Z8",
    "Sovereign Base Areas on Cyprus|283|34.59|32.98|ZC4",
    "Tristan da Cunha and Gough|274|-37.07|-12.31|ZD9"
  ];

  var BY_NAME = {}, BY_DXCC = {}, PREFIX = {};
  ENT.forEach(function (line) {
    var p = line.split("|"), e = { name: p[0], dxcc: +p[1] || 0, lat: +p[2], lon: +p[3] };
    BY_NAME[e.name] = e;
    if (e.dxcc) BY_DXCC[e.dxcc] = e;
    p[4].split(" ").forEach(function (px) { if (px) PREFIX[px] = e; });
  });
  var USA_DXCC = { 291: 1, 6: 1, 110: 1 };

  // ── callsigns ──
  var SUFFIX = /^(P|M|MM|AM|PM|QRP|QRPP|A|R|LH|B|J|\d)$/;
  // Every slash-separated piece of a call that looks like a real callsign.
  function callParts(call) {
    return String(call || "").toUpperCase().trim().split("/").filter(function (x) { return x.length >= 3 && /\d/.test(x) && /[A-Z]/.test(x); });
  }
  // A piece that is only a country prefix (VP2V, KH6, EA8) rather than someone's own call.
  function isPrefixOnly(p) { return !!PREFIX[p] || /^[A-Z0-9]{1,3}d$/.test(p); }
  // The station's own call (the longest piece that isn't just a prefix) — used to match the
  // same contact across loggers. VP2V/WE9G → WE9G.
  function baseCall(call) {
    var parts = callParts(call);
    if (!parts.length) return String(call || "").toUpperCase().trim();
    return parts.slice().sort(function (a, b) { return (isPrefixOnly(a) - isPrefixOnly(b)) || (b.length - a.length); })[0];
  }
  // Same station: the same own call (W1ABC/VE3 is not K2XYZ/VE3). A bare call that is one
  // piece of the other still matches, because some loggers keep only half (VP2V vs VP2V/WE9G).
  function callsMatch(a, b) {
    var pa = callParts(a), pb = callParts(b);
    if (!pa.length || !pb.length) return String(a).toUpperCase().trim() === String(b).toUpperCase().trim();
    if (baseCall(a) === baseCall(b)) return true;
    if (pa.length === 1 && pb.indexOf(pa[0]) >= 0) return true;
    if (pb.length === 1 && pa.indexOf(pb[0]) >= 0) return true;
    return false;
  }
  // The piece that says where the station is: a prefix like VP2V/ or KH6/ wins over the home call.
  function locationPart(call) {
    var segs = String(call || "").toUpperCase().trim().split("/").filter(Boolean);
    if (segs.length < 2) return segs[0] || "";
    var real = segs.filter(function (s) { return !SUFFIX.test(s); });
    if (!real.length) return segs[0];
    if (real.length === 1) return real[0];
    return real.slice().sort(function (a, b) { return (isPrefixOnly(b) - isPrefixOnly(a)) || (a.length - b.length); })[0];
  }
  function russia(c) {
    var m = /^(U[A-I]|R[A-Z]?)(\d)/.exec(c);
    if (!m) return null;
    if (m[2] === "2") return BY_NAME["Kaliningrad"];
    if (m[2] === "8" || m[2] === "9" || m[2] === "0") return BY_NAME["Asiatic Russia"];
    return BY_NAME["European Russia"];
  }
  // Permanent Antarctic bases that often send no grid. Antarctica's one point is McMurdo, which is
  // a whole continent away from most of them (DP1POL, Neumayer III, is on the Atlantic side).
  var BASES = {
    DP1POL: "IB59uh", DP0GVN: "IB59uh", // Neumayer III (Germany)
    KC4AAA: "JA00aa",                   // Amundsen–Scott, South Pole (US)
    "8J1RL": "KC91sa"                   // Syowa (Japan)
  };
  function baseGrid(call) { return BASES[locationPart(call)] || ""; }
  // A US call signing its call area and state: W1AW/7WY is W1AW in Wyoming, W1AW/5NM in New
  // Mexico. Read as prefixes, 7WY is Algeria and 5NM is Nigeria, so this comes first. The digit
  // must be the state's own call area, which leaves real foreign prefixes alone.
  var AREA = { "0": "CO IA KS MN MO NE ND SD", "1": "CT ME MA NH RI VT", "2": "NJ NY", "3": "DE DC MD PA", "4": "AL FL GA KY NC SC TN VA",
    "5": "AR LA MS NM OK TX", "6": "CA", "7": "AZ ID MT NV OR UT WA WY", "8": "MI OH WV", "9": "IL IN WI" };
  function portableState(call) {
    var m = /^([AKNW][A-Z]?\d[A-Z]{1,3})\/(\d)([A-Z]{2})$/.exec(String(call || "").toUpperCase().trim());
    return m && (" " + AREA[m[2]] + " ").indexOf(" " + m[3] + " ") >= 0 ? m[3] : "";
  }
  // Callsign → country entry {name, dxcc, lat, lon}, or null.
  function prefixLookup(call) {
    var c = locationPart(call);
    if (!c) return null;
    if (BASES[c]) return BY_NAME["Antarctica"];
    if (portableState(call)) return entityByDxcc(291);
    var ru = russia(c);
    if (ru) return ru;
    // KC4 is an ordinary US prefix; only KC4AAA–KC4AAF and KC4US… are Antarctic bases.
    if (/^KC4(AA[A-F]|US)/.test(c)) return BY_NAME["Antarctica"];
    for (var n = Math.min(4, c.length); n >= 1; n--) {
      var hit = PREFIX[c.slice(0, n)];
      if (hit) return hit;
    }
    return null;
  }
  // Maritime or aeronautical mobile (W1ABC/MM, W1ABC/AM): at sea or in the air, so in no
  // country or state, and never at the operator's home. MM0ABC and MM/W1ABC are not this.
  function atSea(call) { return /\/(MM|AM)(\/|$)/.test(String(call || "").toUpperCase()); }
  function entityByDxcc(n) { return BY_DXCC[+n] || null; }
  function isUSA(dxcc) { return !!USA_DXCC[+dxcc]; }
  function stateCentre(st, dxcc) {
    st = String(st || "").toUpperCase();
    var s = STATES[st];
    if (!s) return null;
    // Only trust a state code for the US or Canada (other countries reuse two-letter codes).
    if (dxcc && !(USA_DXCC[+dxcc] || +dxcc === 1)) return null;
    if (+dxcc === 1 && !CA_PROV[st]) return null;
    if (USA_DXCC[+dxcc] && CA_PROV[st]) return null;
    return { lat: s[0], lon: s[1], name: s[2] };
  }

  var api = {
    gridToLatLon: gridToLatLon, latLonToGrid: latLonToGrid, grid4: grid4, grid6: grid6, gridSize: gridSize, distKm: distKm, KM_PER_MI: KM_PER_MI,
    STATES: STATES, CA_PROV: CA_PROV, entities: BY_NAME,
    baseCall: baseCall, callsMatch: callsMatch, locationPart: locationPart,
    prefixLookup: prefixLookup, baseGrid: baseGrid, portableState: portableState, entityByDxcc: entityByDxcc, atSea: atSea, isUSA: isUSA, stateCentre: stateCentre
  };
  root.K1Geo = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);

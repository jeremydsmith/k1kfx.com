# General Cup tactics boards
One "## <drill id>" section per drill (ids are in src/build-drills.js). Short and game-first:
a one-line big idea, then the facts the questions test, key answers in **bold**.
Paragraphs are separated by a blank line; single line breaks stay as line breaks.

## rules-priv
**The big idea:** as a General you get most of HF. The Extras keep a slice at the bottom of four bands.

• Extra-only slices are on **80, 40, 20 and 15 meters**. Those are also the bands where a General can't transmit everywhere.
• When you get only part of a voice segment, it's the **upper** part.
• 40 m: **7.125–7.175 MHz** is Extra only.
• 15 m: **21.300 MHz (21,300 kHz)** is General territory (General phone is 21.275–21.450 MHz).
• 30 m: **no phone and no images**. CW and data only.
• 10 m: CW is allowed **on the entire band**. Repeaters only **above 29.5 MHz**.

**Secondary user** on a band: don't cause harmful interference to the primary users, and **accept their interference**.

## prop-sun
**The big idea:** the Sun runs HF. More sunspots open the higher bands; solar storms mess things up.

• More sunspots = better odds of good propagation on the **higher** frequencies. In a quiet Sun, **15, 12 and 10 meters** are the least reliable for distance.
• **20 meters** works worldwide in daylight **at any point** in the solar cycle.
• Solar flux index = solar radio noise at **10.7 cm**.
• The Sun's surface turns about once a month, so conditions repeat on a **26–28 day** cycle.

**Storms, fastest first:**
• Solar flare: its UV and X-rays arrive in **8 minutes**. The sudden ionospheric disturbance hits **lower** frequencies harder than higher ones.
• Coronal mass ejection: **15 hours to several days**.
• Particles from coronal holes: HF gets **disturbed**.

**Earth's magnetic field:**
• Geomagnetic storm = a **temporary disturbance** in Earth's magnetic field. It degrades **high-latitude** HF, but its auroras can **reflect VHF** signals.
• **K-index** = **short-term** stability. **A-index** = **long-term** stability. (K is quicK.)

## el-db
**The big idea:** P = E × I, and decibels are shorthand for "twice" or "half".

• **3 dB** = double or half the power. A **1 dB** loss is about a **20.6%** power loss.
• Parallel resistors: total current = the **sum** of the branch currents.

**Power, three ways:**
• P = E × I: 12 V × 0.2 A = **2.4 W**.
• P = E² ÷ R: 400 V across 800 Ω = **200 W**.
• P = I² × R: 7 mA through 1,250 Ω ≈ **61 mW**.

**RMS:** the AC value that heats a resistor the same as that much DC.
• RMS = peak × 0.707. 17 V peak = **12 V RMS**.
• Peak = RMS × 1.414, and peak-to-peak is twice that: 120 V RMS = **339.4 V peak-to-peak**.
• Across 50 Ω, E = √(P × R): 1,200 W = **245 V RMS**.

**PEP from peak-to-peak volts across 50 Ω:** halve it, × 0.707, then E² ÷ R.
• 200 V p-p = **100 W PEP**. 500 V p-p = **625 W PEP**.
• Unmodulated carrier: PEP = average power, a ratio of **1.00**. 1,060 W average = **1,060 W PEP**.

## rules-practice
**The big idea:** antennas, beacons and "good practice". Local rules must make room for ham radio, and the FCC decides what good practice means.

• Antenna up to **200 feet** (not near an airport): no FAA notice or FCC registration needed.
• State and local antenna rules must **reasonably accommodate** ham radio and be the **minimum practical** for their legitimate purpose.
• "Good engineering and good amateur practice" for anything Part 97 doesn't cover is decided by **the FCC**.

**Beacons:**
• Purpose: **observing propagation and reception**.
• Only **one beacon per band** from the same location. Power limit **100 W PEP**.
• Automatic HF beacons: **28.20–28.30 MHz**.

**What you may send:**
• One-way transmissions to help people **learn Morse code** are fine.
• Any station may occasionally retransmit **US government weather and propagation forecasts**.
• Abbreviations and procedural signals are fine **if they don't obscure the meaning**.
• Contacts abroad are OK with any country **except** ones that told the ITU they **object**.

## rules-power
**The big idea:** most bands allow 1,500 W, a few have special limits, and power is always measured as PEP output.

• The FCC measures power as **PEP output** from the transmitter.
• **1,500 W PEP** on 160 m (1.8 MHz), 12 m and 10 m (28 MHz).
• 30 m (10.140 MHz): **200 W PEP**.

**60 meters:**
• USB bandwidth limit: **2.8 kHz**.
• Using an antenna other than a dipole? **Keep a record of its gain**.

**New digital protocol:** before using it on the air, **publicly document** its technical details.

## rules-ve
**The big idea:** who runs exams, how credit works, and whose rules apply when you operate remotely.

**Exams and examiners:**
• As a General you may give **Technician exams only**.
• A Technician exam needs **three VEs, General or higher**, watching.
• VEs are accredited by a **Volunteer Examiner Coordinator (VEC)**.
• Minimum VE age: **18**. A non-US citizen can be a VE with an **FCC license of General or above**.

**Credit and upgrades:**
• A CSCE is good for **365 days** of exam credit.
• With a General CSCE, a Technician may use **any General or Technician segment**.
• Until the upgrade shows in the FCC database, add **"AG"** after your call **whenever you use General privileges**.
• Ever held a General, Advanced or Extra that wasn't revoked? You get **partial credit**.
• Expired and past the 2-year grace period: show proof of the old license **and pass the current Element 2** (Technician) exam.

**Remote control:**
• Running a US station from abroad: you need a **US license**.
• Running a South American station from the US: **only that country's rules** apply.

## rules-control
**The big idea:** third-party traffic, repeaters, automatic stations, and where you have to be extra careful.

**Third parties:**
• A third party whose license was **revoked and not reinstated** can't take part.
• Under a third-party agreement, messages must be about **ham radio, personal remarks, or emergencies**.
• Third-party traffic by remote control: **whenever the rules allow it anyway**.

**Repeaters and automatic stations:**
• A 10 m repeater may relay a Technician's 2 m signal **only if the 10 m repeater's control operator is General or higher**.
• Contacting an automatic digital station outside the automatic segments: the station starting the contact must be under **local or remote control**.
• Automatic RTTY and data stations can talk to each other **anywhere on 6 m and shorter**, and in **limited HF segments**.

**Watch out for interference:** **all of these** need special care:
• operating within **1 mile of an FCC monitoring station**
• bands where ham radio is **secondary**
• **spread spectrum** (max **10 W PEP**)

**Odds and ends:**
• North and South America are **ITU Region 2**.
• 2.4 GHz: **no part** lets you talk to unlicensed Wi-Fi.
• Stay off **14.100, 18.110, 21.150, 24.930 and 28.200 MHz**: that's the **propagation beacon** network.

## op-phone
**The big idea:** HF voice is SSB. Low bands use lower sideband, high bands use upper.

• Most common HF voice mode: **single sideband**. It uses **less bandwidth** with **better power efficiency**.
• SSB sends **one sideband**; the other sideband and the carrier are **suppressed**.
• **Lower sideband** on 160, 75 and 40 m, simply because it's **accepted practice**.
• **Upper sideband** on 14 MHz and up (20, 17, 12 m and so on) and for SSB on **VHF and UHF**.

**On the air:**
• To break into a contact, **say your call sign once**.
• "CQ DX" from the lower 48: only stations **outside the lower 48** should answer.
• VOX means **hands-free** transmitting.
• Set ALC with the **transmit audio or mic gain**.

## op-bands
**The big idea:** nobody owns a frequency, so listen first, leave space, and follow the band plan.

• Except in emergencies, **no station has priority** on any frequency.
• A station in distress breaks in: **acknowledge them first** and find out what help they need.
• Interference because propagation shifted? **Work it out with the other stations**.
• Before calling CQ: on CW send **"QRL?"** plus your call. On phone, **ask if the frequency is in use**, plus your call.
• Spacing: CW **150–500 Hz** apart, SSB **2–3 kHz** apart.
• Choose frequencies by the **voluntary band plan**. On 6 m, **50.100–50.125 MHz** is for contacts with stations **outside the lower 48**.

**Nets and emergencies:**
• Good net practice: have a **backup frequency**.
• RACES control operator: **only someone with an FCC amateur license**.
• RACES drills: up to **1 hour per week** without special permission.

## op-cw
**The big idea:** Morse has its own shorthand. Learn the Q signals and prosigns on the exam.

• **QSK** (full break-in): you can hear **between the dots and dashes** you send.
• **Zero beat**: match your transmit frequency to the **station you're hearing**.
• Answer a CQ at the **fastest speed you copy comfortably, but no faster than the CQ**.
• **C** after an RST report = **chirpy** (unstable) signal.

**Q signals and prosigns:**
• **QRS?** = please **send slower**.
• **QRL?** = **is this frequency in use?**
• **QSL** = I **received and understood**.
• **QRN** = I'm troubled by **static**. (QRM is interference from other stations.)
• **QRV** = I'm **ready to receive**.
• **KN** = I'm listening only for the **specific station(s)** I'm talking with.
• **AR** = **end of a formal message**.

## op-hf
**The big idea:** hams police themselves, and a few HF habits help you find, aim at and log contacts.

**Volunteer Monitors:**
• Volunteers **formally enlisted** to watch the bands for rule violations.
• The goal is to help hams **self-regulate** and follow the rules.
• To find a stuck carrier holding a repeater on: **compare beam headings** on the repeater input with other monitors.

**HF habits:**
• Calling any station: **"CQ" a few times, "this is," your call a few times**, then listen.
• Long path: point your beam **180 degrees** from the short-path heading.
• An **azimuthal map** shows true **bearings and distances** from one spot.
• Phonetics: NATO style is **Alpha, Bravo, Charlie, Delta**.
• Signal reports at the start let each station **adjust to conditions**.
• **QRP** = **low power**.
• Contests still need **normal FCC identification**.
• A log helps you **answer the FCC** if they ask about your station.

## op-digital
**The big idea:** FT8, RTTY, PACTOR and Winlink each have their own rules of the road.

**FT8 and friends:**
• JT65, JT9, FT4 and FT8 run on **USB**.
• FT8 needs your computer clock right to about **1 second**.
• On 20 m, FT8 lives at about **14.074–14.077 MHz**. Most digital modes sit between **14.070 and 14.100 MHz**.
• To answer a CQ, find a clear spot in the **other time slot** from the caller.

**RTTY:**
• RTTY by AFSK on an SSB rig uses **LSB**. Standard shift: **170 Hz**.
• Can't decode a signal that looks tuned in? **All of these** could be why: mark and space **reversed**, wrong **baud rate**, wrong **sideband**.

**PACTOR, VARA and Winlink:**
• Interference to PACTOR or VARA causes **all of these**: retries and timeouts, long pauses, and failed connections.
• PACTOR links only **two stations**, so you **can't join** a contact.
• **VARA** is a digital protocol used with **Winlink**.
• **Winlink** is **all of these**: email over ham radio, a form of packet radio, and it runs on both VHF and HF.
• A Winlink Remote Message Server is also called a **gateway**. Reach one by sending a **connect message on its published frequency**.
• **AREDN** mesh networks provide **high-speed data** during emergencies and community events.

## st-setup
**The big idea:** the knobs and add-ons on an HF rig, and what each one fixes.

**Cleaning up what you hear:**
• **Notch filter**: removes an interfering **carrier** inside your passband.
• **Reverse sideband** on CW: can dodge **interference** from other signals.
• **Noise blanker**: **turns gain down during each noise pulse**.
• **Noise reduction**: turn it up too far and signals get **distorted**.
• **Receive attenuator**: stops **overload** from very strong signals.
• **Dual VFO**: **transmit on one frequency, listen on another**.

**Transmitting and amplifiers:**
• **ALC** stops an amplifier being **overdriven**. Keep it **inactive for AFSK data**, because it **distorts** the signal.
• **Antenna tuner**: increases **power transfer** from the transmitter to the feed line.
• Tube amp **TUNE**: look for a **pronounced dip** in plate current.
• Tube amp **LOAD**: get the power you want **without exceeding the maximum plate current**.
• Delay RF after keying an external amp so it has time to **switch the antenna** over.
• **Electronic keyer**: makes the **dots and dashes automatically**.

## st-speech
**The big idea:** sound louder with a speech processor, read the S meter in 6 dB steps, and keep your whole sideband inside the band.

**Speech processor:**
• It makes your voice **sound louder** by raising **average power**.
• Set wrong, it causes **all of these**: distorted speech, extra intermodulation, and too much background noise.

**S meter:**
• It measures **received signal strength**. **1 S unit = 6 dB**.
• S8 to S9 takes about **4 times** the power (6 dB).
• 20 dB over S9 is **100 times** the power of S9.

**Sidebands and band edges (3 kHz wide signal):**
• **LSB** sits **below** the displayed frequency: 7.178 MHz covers **7.175–7.178 MHz**.
• **USB** sits **above** it: 14.347 MHz covers **14.347–14.350 MHz**.
• So with LSB stay **at least 3 kHz above** the bottom edge, and with USB **at least 3 kHz below** the top edge.

## st-mobile
**The big idea:** HF in a car is limited by its short antenna; on solar, protect the battery.

**Mobile:**
• The biggest limit is the **efficiency of the short antenna**. Short antennas also have very **narrow bandwidth**.
• **Capacitance hat**: makes a short antenna **electrically longer**.
• **Corona ball**: reduces RF **discharge from the tip**.
• Power a 100 W rig **straight from the battery with heavy wire** (fused). The accessory socket's wiring **can't handle the current**.
• Noise in a car comes from **all of these**: the charging system, the fuel system and the control computers.

**Solar:**
• Panel cells are wired **series-parallel**. One silicon cell gives about **0.5 V**.
• A **series diode** stops the battery **draining back through the panel** in the dark.
• Charging a lithium iron phosphate battery? The panel needs a **charge controller**.

## tb-test
**The big idea:** pick the right meter for the job: scope for waveforms, meters for numbers, analyzers for antennas.

**Oscilloscope:**
• It has **horizontal and vertical amplifiers**.
• It shows **complex waveforms**, which a voltmeter can't.
• Best tool for checking a CW **keying waveform**.
• For the RF envelope, feed the vertical input the transmitter's **attenuated RF output**.

**Meters:**
• Voltmeters have **high input impedance** so they don't **load** the circuit.
• Digital meters are more **precise**. Analog meters are better for tuning to a **peak or dip**.
• A **directional wattmeter** can tell you **SWR**.

**Two-tone test:** two **non-harmonically related audio tones**, to check **linearity**.

**Antenna analyzer:**
• For SWR, connect it to the **antenna and feed line**.
• It can also measure **coax impedance**.
• Strong nearby signals put **received power** into it and mess up the readings.

## tb-rfi
**The big idea:** stop RF getting where it shouldn't. Most fixes are a capacitor, a ferrite choke, or bonding everything together.

**Interference:**
• Interference across **many frequencies**: look for **arcing** at a bad connection.
• RF in audio gear sounds like **distorted speech** from an SSB transmitter, and **on-off humming or clicking** from CW.
• Fix audio circuits with a **bypass capacitor**.
• Common-mode current on an audio cable: add a **ferrite choke**.

**Grounding and bonding:**
• **Bond all enclosures together**: this minimizes **ground loops** and RF **hot spots**.
• A ground loop in your audio can cause reports of **hum** on your signal.
• RF burns can mean the ground wire has **high impedance** on that frequency. A **resonant** ground puts **high RF voltage on your equipment cases**.
• Ground metal cases so **hazardous voltages can't appear** on them.
• No **solder** in lightning grounds: a strike's heat would **destroy the joint**.

## prop-muf
**The big idea:** between the LUF and the MUF, signals bounce back to Earth. Just below the MUF works best.

• **MUF** = **Maximum** Usable Frequency between two points. **LUF** = **Lowest** Usable Frequency between two points.
• Between the LUF and the MUF, signals are **refracted back to Earth**.
• Below the LUF they're **absorbed** before arriving. If the LUF climbs above the MUF, there's **no normal skywave** on that path.
• Least loss for long skip: **just below the MUF**.
• The MUF depends on **all of these**: path distance and location, time of day and season, and solar radiation and disturbances.

**Distance per hop:**
• F2 region: about **2,500 miles**. E region: about **1,200 miles**.

**Odds and ends:**
• Hearing a station on both short and long path: a **slight echo**.
• Check propagation with **internet networks of automated receivers** that show where you're being heard.
• Low HF bands in summer: lots of **static**.

## prop-iono
**The big idea:** the ionosphere has layers. D soaks up low bands in daytime, F2 is the highest and gives the longest skip.

• **D region**: **closest** to Earth. In daylight it **absorbs** signals below 10 MHz, which is why 40, 60, 80 and 160 m are hard for distance **during the day**.
• **F2** gives the longest skip because it's the **highest**.
• **Critical frequency**: the **highest frequency** that still comes back at a given angle.
• **Critical angle**: the **highest takeoff angle** that still comes back.

**Scatter:**
• **Scatter** lets you hear stations **inside the skip zone**.
• Scatter signals **flutter**, sound **distorted** (energy arrives by **several paths**), and are **weak** (only a **small part** of the energy gets scattered).

**NVIS:** near vertical incidence skywave, **short-range** MF or HF using **high angles**.

## sig-mod
**The big idea:** modulation changes a carrier's amplitude, frequency or phase to carry information. Too much of it spreads your signal out.

**The three kinds:**
• **AM** varies the **power level**.
• **FM** varies the **frequency**.
• **PM** varies the **phase**. A **reactance modulator** on an RF amplifier stage makes **PM**.
• **Direct FSK**: a digital signal **shifts an oscillator's frequency** directly.

**Voice:**
• Narrowest phone mode: **single sideband**.
• **Overmodulation** means **too much bandwidth**.
• **Flat-topping** on AM: distortion from **too much drive or speech level**.
• **Modulation envelope**: the line joining the **signal's peaks**.

**Digital:**
• **QPSK** uses **0, 90, 180 and 270 degree** phase shifts, one per **pair of bits**.
• QPSK31 is **all of these**: sideband sensitive, error-correcting, and about as wide as BPSK31.
• FT8 uses **8-tone FSK**.

**Will the link work?**
• **Link budget** = transmit power + antenna gains − losses, as seen at the receiver.
• **Link margin** = received level − the **minimum the receiver needs**.

## sig-mix
**The big idea:** mixers make sum and difference frequencies. That's useful in a radio, and a nuisance when it happens by accident.

**Mixers:**
• Mixing two RF signals = **heterodyning**. The output holds the **sum and difference**.
• Tune the **local oscillator** to move different signals to the IF.
• **Image response**: interference from a signal **twice the IF** away from the one you want.
• A **multiplier** stage makes a **harmonic** to reach a VHF FM frequency.

**Intermodulation (unwanted mixing):**
• Two signals mixed in a **non-linear** circuit make **intermodulation**.
• **Odd-order** products (like **2F1 − F2**) land **closest** to the original signals.

**Bandwidth math:**
• FM bandwidth = 2 × (deviation + audio). 5 kHz + 3 kHz → **16 kHz**.
• A 12.21 MHz oscillator multiplied up to 146.52 MHz is ×12, so 5 kHz deviation needs only **416.7 Hz** at the oscillator.
• Faster symbol rate = **wider** bandwidth.
• Match receiver bandwidth to the mode for the **best signal-to-noise ratio**.
• Know your mode's **duty cycle**: high-duty modes can exceed the rig's **average power rating**.

## sig-digital
**The big idea:** digital modes trade speed for reliability, and they talk in codes like Baudot and Varicode.

**Modes:**
• **FT8** decodes signals at **very low signal-to-noise**. An FT8 report of +3 = **+3 dB SNR in a 2.5 kHz bandwidth**.
• **WSPR** = low-power **propagation beacon**.
• Digital voice: **DMR, D-STAR and System Fusion**.

**Codes:**
• **Baudot**: **5 bits** plus start and stop bits.
• **PSK31** uses **Varicode**. **Capital letters** take longer codes, so they **slow** you down.
• FSK's two tones are **mark and space**.

**Error handling:**
• **FEC** (forward error correction) sends **extra, redundant data**.
• In **ARQ**, a **NAK** asks for that packet **again**. Too many failed tries and the connection **drops**.
• A packet frame's routing info is in the **header**.
• Mesh networks: if one node fails, packets can take **another route**.

**Waterfall display:**
• **Frequency across**, **strength as brightness**, **time going down**.
• Vertical lines beside a data signal = **overmodulation**.

## ant-feed
**The big idea:** match the antenna to the feed line, or power bounces back and SWR goes up.

• Reflected power comes from a **mismatch** between feed line and antenna impedance. **Match them** to prevent standing waves.
• SWR = the bigger impedance ÷ the smaller: 50 Ω into 200 Ω = **4:1**; 50 Ω into 10 Ω = **5:1**.
• A tuner at the transmitter doesn't fix the line: 5:1 on the line **stays 5:1**.
• High SWR **adds loss** in a lossy line. A lossy line **lowers** the SWR you measure at the transmitter end.

**Feed lines:**
• Coax loss **goes up** with frequency. Loss is given in **dB per 100 feet**.
• **Window line** is about **450 Ω**.
• Parallel-line impedance depends on the **spacing** and **radius** of the conductors.

## ant-dipole
**The big idea:** dipoles and verticals are the HF basics. Know their lengths, patterns and feed impedances.

**Lengths:**
• Half-wave dipole ≈ 468 ÷ MHz feet: 14.250 MHz ≈ **33 ft**; 3.550 MHz ≈ **132 ft**.
• Quarter-wave vertical ≈ 234 ÷ MHz: 28.5 MHz ≈ **8 ft**.

**Patterns:**
• Dipole in free space: a **figure-eight** at right angles to the wire.
• Dipole under **½ wavelength high**: nearly **omnidirectional** (at high angles).
• Quarter-wave vertical: **omnidirectional** around the horizon.

**Feed point impedance:**
• Lower the dipole toward 1/10 wavelength and it **steadily drops**.
• Move the feed point from the center toward an end and it **steadily rises**.
• To bring an elevated ground-plane to about 50 Ω, **slope the radials down**.

**Odds and ends:**
• Ground-mounted vertical radials go **on the surface or a few inches under it**.
• Horizontal antennas have **lower ground losses** than vertical ones.
• A random wire straight into the rig can put **RF current on your station gear**.

## ant-beam
**The big idea:** a Yagi uses a reflector and directors around a half-wave driven element. More boom and directors means more gain.

• Driven element: about **½ wavelength**. The **reflector is longer**, the **director shorter**.
• A longer boom and more directors mainly add **gain**.
• **Fatter elements** widen the **bandwidth**.
• **All of these** tune gain, front-to-back and SWR bandwidth: **boom length**, **number of elements** and **element spacing**.
• **Front-to-back ratio** = power in the **main lobe** vs. the **opposite direction**.
• **Main lobe** = the direction of **strongest** radiation.
• **dBi = dBd + 2.15 dB**.
• Two Yagis stacked ½ wavelength apart: about **3 dB** more gain.

**Matching:**
• **Beta (hairpin) match**: a **shorted stub** at the feed point.
• **Gamma match**: the driven element **doesn't need insulating** from the boom.

## ant-special
**The big idea:** special antennas for special jobs: NVIS, multiband, receiving, and mobile.

• **NVIS** on 40 m in daytime: a **horizontal dipole 1/10 to 1/4 wavelength** high.
• **End-fed half-wave**: **very high** feed impedance.
• **Inverted V**: a dipole hung from **one center support**.
• **Traps** allow **multiband** operation. Downside of multiband antennas: **poor harmonic rejection**.
• **Log-periodic**: element lengths and spacing change **logarithmically**, giving **wide bandwidth**.
• Stacking horizontal Yagis vertically **narrows the main lobe in elevation**.
• **Halo** (VHF/UHF): **omnidirectional** in its own plane.
• **Beverage**: **directional receiving** on MF and low HF.
• Small loop (under 1/10 wavelength around): **nulls broadside** to the loop.
• **Screwdriver** mobile antenna: tunes by changing its **base loading coil**.

## cmp-parts
**The big idea:** the parts bin: batteries, capacitors, resistors, diodes, transistors and tubes.

**Batteries:**
• Don't run a 12 V lead-acid below **10.5 V**.
• **Low internal resistance** = **high discharge current**.

**Passive parts:**
• **Electrolytic** capacitors: **lots of capacitance for their size**.
• **Ceramic** capacitors (low voltage): **cheap**.
• No **wire-wound** resistors in RF: their **inductance** makes circuits unpredictable.
• An inductor above its **self-resonant frequency** acts like a **capacitor**.

**Semiconductors:**
• Diode turn-on voltage: **germanium 0.3 V**, **silicon 0.7 V**.
• A transistor used as a switch sits at **saturation or cutoff**.
• **MOSFET**: the gate is insulated from the channel by a **thin insulating layer**.

**Vacuum tubes:**
• The **control grid** regulates electron flow from cathode to plate.
• The **screen grid** cuts **grid-to-plate capacitance**.

## cmp-ics
**The big idea:** chips, displays, ferrites and connectors. Know which does what.

**Chips:**
• **MMIC** = **Monolithic Microwave Integrated Circuit**.
• **CMOS** beats TTL on **low power use**.
• An op-amp is an **analog** device.
• An **LED** lights when **forward biased**.

**Ferrites:**
• How a ferrite behaves at a frequency depends on its **material mix**.
• Toroid cores give **all of these**: big inductance, a core tuned to a frequency range, and a field kept **inside the core**.
• A ferrite bead stops common-mode current on coax by adding **impedance** in its path.

**Connectors:**
• **BNC**: good to about **4 GHz**.
• **Type N**: **moisture-resistant**, good to **10 GHz**.
• **SMA**: **small, threaded**, good to several GHz.
• **RCA phono**: **low-frequency or DC** connections to a rig.

## el-react
**The big idea:** coils and capacitors resist AC in opposite ways. At resonance the two cancel out.

• **Reactance** (letter **X**, measured in **ohms**): opposition to AC from **inductance or capacitance**, in a coil or a capacitor alike.
• **Inductor**: reactance **rises** as frequency goes up.
• **Capacitor**: reactance **falls** as frequency goes up.
• **Impedance** = **voltage ÷ current**. Its inverse is **admittance**.

**Resonance:**
• At resonance, inductive and capacitive reactance **cancel**.
• In a **series** LC circuit that makes the impedance **very low**.

**Matching at RF:** **all of these** work: a **transformer**, a **pi-network**, or a **length of transmission line**.

## el-series
**The big idea:** resistors and coils add in series. Capacitors are the odd one out: they add in parallel.

**Adding up:**
• Resistors and inductors **in series**: just add. 20 mH + 50 mH = **70 mH**.
• Capacitors **in parallel**: just add. 5 nF + 5 nF + 750 pF = **10.75 nF**.
• Resistors and inductors **in parallel**, or capacitors **in series**: 1 ÷ (1/a + 1/b …).
  ◦ 100 Ω ∥ 200 Ω ≈ **67 Ω**. 10, 20 and 50 Ω in parallel ≈ **5.9 Ω**.
  ◦ Three 10 mH in parallel = **3.3 mH**. Three 100 µF in series = **33.3 µF**.
  ◦ 20 µF and 50 µF in series = **14.3 µF**.
• More capacitance: add a capacitor **in parallel**. More inductance: add an inductor **in series**.

**Transformers:**
• Voltage appears on the secondary through **mutual inductance**.
• Voltage follows the turns ratio: 500 → 1,500 turns is ×3, so 120 V becomes **360 V**.
• Feed a 4:1 step-down transformer backwards and the voltage is **multiplied by 4**.
• In a step-up transformer the primary wire is thicker because it carries **more current**.
• Impedance matching uses the **square root** of the impedance ratio: 600 Ω to 50 Ω → **3.5 to 1**.

## ckt-power
**The big idea:** a power supply turns AC into steady DC: rectify, filter, and bleed off the leftover charge. Plus the symbols in Figure G7-1.

**Rectifiers:**
• **Half-wave**: **one diode**, uses **180°** of the AC cycle.
• **Full-wave**: **two diodes and a center-tapped transformer**, uses all **360°**.
• Unfiltered full-wave output: **DC pulses at twice the AC frequency**.

**The rest of the supply:**
• The filter uses **capacitors and inductors**.
• **Bleeder resistor**: **drains the filter capacitors** when the power is off.
• **Switchmode** supplies run at **high frequency**, so their parts can be **smaller**.

**Figure G7-1:**
• **1** = field effect transistor (FET)
• **2** = NPN transistor
• **5** = Zener diode
• **6** = solid-core transformer
• **7** = tapped inductor

## ckt-amp
**The big idea:** amplifier classes trade faithfulness for efficiency. Oscillators are amplifiers that feed themselves. Plus a little digital logic.

**Amplifiers:**
• **Class A** conducts **100%** of the time. **Class C** is the **most efficient**.
• Class C is fine for **FM**, not for AM or SSB.
• **Linear amplifier**: the output **keeps the input's waveform**.
• Efficiency = **RF output ÷ DC input**.
• **Neutralizing** stops an amplifier **oscillating by itself**.

**Oscillators:**
• A sine-wave oscillator is a **filter plus an amplifier in a feedback loop**.
• An LC oscillator's frequency is set by the **inductance and capacitance** in its tank.

**Digital logic:**
• **AND gate**: output is high only when **both inputs are high**.
• A 3-bit counter has **8** states (2 × 2 × 2).
• **Shift register**: a clocked chain that **passes data along step by step**.

## ckt-radio
**The big idea:** what's inside a modern transceiver: sideband generation, filters, DSP and software-defined radio.

**Making and receiving SSB:**
• A **balanced modulator** makes **double-sideband** RF. A **filter** picks one sideband.
• A **product detector** pulls the audio out in an **SSB receiver**.
• **DDS**: a **variable frequency** with **crystal stability**.
• Matching transformer at the output: gives the transmitter and feed line the **impedance they want**.

**Filters:**
• **Cutoff frequency**: where output drops **below half** the input power.
• A band-pass filter's bandwidth is measured between its **upper and lower half-power** points.
• **Insertion loss**: loss **inside** the passband. **Ultimate rejection**: the most it can block **outside** it.
• **DSP** filters can make a **wide range of bandwidths and shapes**.

**Receivers and SDR:**
• Receiver sensitivity depends on **all of these**: input amp gain, demodulator bandwidth, and input amp **noise figure**.
• SDR I and Q signals are **90°** apart. I-Q lets an SDR make **any type of modulation**.
• In an SDR, software does **all of these**: filtering, detection and modulation.

## safe-rf
**The big idea:** RF heats body tissue, so every station over 1 milliwatt must check its exposure and keep people out of strong fields.

• RF affects the body by **heating** tissue.
• The rules cover **every station** averaging more than **1 milliwatt**.
• Exposure depends on **all of these**: **duty cycle**, **frequency** and **power density**.
• **Time averaging**: total exposure **averaged over a set period**. A **lower duty cycle** allows **more power**.

**Checking your station:**
• Prove compliance with **all of these**: **OET Bulletin 65** calculations, **computer modeling**, or **measurements with calibrated gear**.
• Don't qualify for the exemption? Do an evaluation using **OET Bulletin 65**.
• Accurate field measurement needs a **calibrated field strength meter and calibrated antenna**.
• Routine duty: **evaluate**, and **keep people out** of high-exposure spots.

**If it's too strong:**
• Over the limits? **Act to prevent people being exposed**.
• Neighbor in your beam's main lobe? Make sure it **can't point at them** while they're there.
• Indoor antenna: keep **MPE limits** met in **occupied rooms**.

## safe-station
**The big idea:** house wiring, lightning and towers can kill. Fuse the hot wires, ground everything together outside, and lock out power before you climb.

**AC wiring (National Electrical Code):**
• The Code covers your station's **electrical safety**.
• In a 240 V four-wire circuit, fuse **only the hot wires**.
• **20 A breaker → #12 wire** minimum. **#14 wire → 15 A** fuse.
• A **GFCI** trips when current flows from a **hot wire straight to ground**.
• **Interlock**: cuts **dangerous voltage** when the cabinet opens.

**Lightning:**
• Lightning ground system goes **outside the building**.
• Ground rods must be **bonded together with all other grounds**.
• Lightning arrestors go **where the feed lines enter** the building.

**Towers and the rest:**
• Before climbing: **lock out and tag** all power to the tower.
• Harness: **rated for your weight** and **within its service life**.
• Generators: run them somewhere **well ventilated**.
• Lead solder: **wash your hands** so lead doesn't get into food.

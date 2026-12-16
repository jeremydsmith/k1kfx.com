**THE TECHNICIAN WALKTHROUGH**

A Plain-English Guide to the 2026–2030 Ham Radio Exam

*For the Secret Radio Club*

Based exclusively on the 2026–2030 FCC Element 2 Question Pool

(Effective July 1, 2026 – June 30, 2030)

# Before We Start

You already know more than you think. The Field Manual covered radio waves, frequency, wavelength, antennas, repeaters, FM, RF safety, power, and operating etiquette. All of that maps directly onto exam topics. This guide fills in the gaps — the electronics, the math, the specific FCC rules, and a few things (like satellites and digital modes) that are genuinely cool once you understand them.

**The exam:** 35 multiple-choice questions drawn from a public pool of about 409 questions. You need 26 right to pass — that's 74%. There is no minimum age. The questions and correct answers are published, which means you can study the actual test. That's not cheating; it's how ham radio licensing has always worked.

**How to use this guide:** Read it front to back. It's organized to build on itself — electricity before components, components before circuits, and so on. When you hit something you already know from the Field Manual, it'll go fast. When you hit something new, slow down.

**Then drill the actual questions:** Go to **HamStudy.org** and select the 2026–2030 Technician pool. It's free, it tracks which questions you're weak on, and it's the single best tool for turning understanding into a passing score. This guide teaches you *why* the answers are what they are. HamStudy drills *which letter* to pick.

**THE EXAM AT A GLANCE**

35 questions, need 26 correct (74%). All multiple choice, drawn from the public pool.

No minimum age. Three license classes exist today: Technician, General, Amateur Extra.

You get your call sign and license by email from the FCC after passing.

License is good for 10 years and can be renewed.

# 1. The FCC Rules

This is the biggest section on the exam — six of your 35 questions come from here. The good news is that most of it is common sense once you understand the framework.

## Why Ham Radio Exists

The FCC's Part 97 rules spell out the "Basis and Purpose" of amateur radio. The key phrase to remember: *advancing skills in the technical and communication phases of the radio art*. That's the official reason ham radio exists — not commercial use, not broadcasting, but learning and experimenting. The agency that enforces all of this is the FCC (not the ARRL, which is a private club, not a government agency).

## License Classes and Getting Licensed

The FCC currently issues three classes of amateur license: **Technician, General, and Amateur Extra**. (You may see references to older classes like Novice or Advanced — those still exist on paper for people who already hold them, but the FCC doesn't issue new ones.) Any licensed amateur can apply for a vanity call sign — a custom call sign you pick yourself.

Your license is good for **10 years**. You can renew it, and if you forget, there's a two-year grace period during which you can still renew — but you *cannot transmit* during the grace period. The FCC needs a valid email address for you. If they can't reach you by email, they can revoke your station license or suspend your operator license. After you pass the exam, the FCC sends you an email with a link to download your license, and it also appears in the FCC's ULS database — that database entry is what officially proves you're licensed.

There's a small FCC application fee when you first get licensed (currently $35). Exam sessions are run by volunteer examiners — at least three of them for each session — through organizations called VECs.

## Where You Can Operate

FCC amateur radio rules apply anywhere the FCC has jurisdiction — that's the 50 U.S. states, the District of Columbia, and U.S. territories. In international waters you may operate from a U.S.-documented vessel with the master's (captain's) permission, and FCC rules still apply to your amateur station.

## Frequencies and Power

As a Technician, you get **full privileges on all amateur bands above 30 MHz** — that's 6 meters (50 MHz), 2 meters (144 MHz), 70 centimeters (420–450 MHz), and higher. You also get limited HF privileges: CW (Morse code) on parts of 80, 40, 15, and 10 meters, plus **phone (voice) on 10 meters from 28.300 to 28.500 MHz**. Technicians can also use digital modes like FT8 on 10, 6, and 2 meters.

**KEY FREQUENCIES TO KNOW**

146.520 MHz — National FM simplex calling frequency (2 meters)

52.525 MHz — In the 6-meter band

222.15 MHz — In the 1.25-meter band

28.300–28.500 MHz — Technician phone privileges on 10 meters

28.200–28.300 MHz — Where HF propagation beacons live

50.0–50.1 MHz and 144.0–144.1 MHz — CW-only segments

**Power limits:** On VHF and above, Technicians can run up to **1,500 watts PEP** (though almost nobody needs that much). On the HF bands, you're limited to **200 watts PEP**. In practice, you should always use the minimum power necessary to make the contact — that's not just etiquette, it's the rule.

### Repeater Offsets

You already know how repeaters work from the Field Manual. For the exam, know the standard offsets: on **2 meters, the offset is plus or minus 600 kHz**. On **70 cm, it's plus or minus 5 MHz**. The repeater's output frequency is what you see listed — your radio automatically shifts its transmit frequency by the offset.

## What You Can and Can't Do on the Air

The basic rule is: you can communicate about anything related to amateur radio or personal topics. International communications must be "incidental to the purposes of the Amateur Radio Service and remarks of a personal character." What you *cannot* do:

**No broadcasting** — ham radio is two-way communication, not a broadcast station. "Broadcasting" means transmissions intended for reception by the general public. **No business communications** — you can't use your ham radio to run a business. **No music** — with a narrow exception for incidental retransmission of manned spacecraft audio. **No obscene or indecent language**. **No encrypted communications** — with one exception: control commands sent to space stations or model craft. And absolutely **no willful interference** with another station, ever, for any reason.

## Station Identification

You must identify your station with your FCC call sign **at least every 10 minutes during a communication and at the end of the communication**. On phone (voice), you identify using English — the FCC encourages (but doesn't require) phonetics. You can use tactical call signs like "Race Headquarters" during events, but you still need to give your real call sign on the 10-minute schedule. The one exception to identifying: transmissions that control model craft (RC cars, planes, etc.).

## Control Operators

Every amateur station must have a **control operator** — a licensed amateur who is responsible for the station's transmissions and FCC compliance. The station licensee designates who the control operator is. Here's the key rule: the transmitting privileges of the station are determined by the **control operator's license class**, not the station licensee's. So if an Extra Class operator owns a station but a Technician is the control operator, that station can only use Technician frequencies. A Technician can never be the control operator on an Extra-only frequency segment, not even if an Extra Class licensee says it's okay.

If the control operator isn't the station licensee, *both* the control operator and the station licensee are responsible for proper operation. A station can never transmit without a control operator — never.

### Control Types

There are three types of station control. **Local control** means the operator is right there at the radio. **Remote control** means operating the station from a distance — like over the internet. **Automatic control** means no operator is present and the station runs itself — the classic example is a repeater. Any station may be remotely controlled.

## Third-Party Communications and Club Stations

"Third-party communication" means passing a message on behalf of someone who isn't the control operator — like letting a friend talk on your radio. This is legal within the U.S. When communicating with a station in a foreign country, you can only do third-party communication if the U.S. has a third-party agreement with that country.

A club station license requires at least **four members**. A repeater is a station that simultaneously retransmits the signal of another amateur station on a different channel. If a repeater accidentally retransmits something that violates FCC rules, it's the *control operator of the originating station* who's accountable — not the repeater owner.

## Interference and Shared Bands

On some frequencies, amateur radio is the *secondary* user — meaning other services have priority. When you're operating on a secondary band segment, you must avoid interfering with the primary users. You should also stay away from the exact edge of any band or sub-band: your modulation sidebands could spill over, your transmitter's frequency display might not be perfectly calibrated, and frequency drift could push you out of bounds.

Frequency coordinators are volunteer amateurs selected by local amateur operators to recommend repeater and auxiliary station frequencies. They're not FCC employees.

## Emergencies and Public Service

FCC rules *always* apply to amateur stations — even in emergencies. But here's the important nuance: in a genuine emergency involving the immediate safety of human life or protection of property, a control operator *is* permitted to operate outside their normal frequency privileges. RACES (Radio Amateur Civil Emergency Service) requires certification by a civil defense organization in addition to your ham license. ARES (Amateur Radio Emergency Service) is a volunteer group through the ARRL — no special certification required.

# 2. Operating Procedures

Three exam questions come from here. Most of this will feel familiar from the Field Manual and your GMRS experience.

## Making Contact

Before transmitting, listen first to make sure the frequency is clear. To call someone specific, say their call sign followed by yours. To call anyone, use "CQ" — it means "calling any station." To respond to someone calling CQ, say *their* call sign followed by *your* call sign. Even test transmissions require station identification.

Simplex means transmitting and receiving on the same frequency — what you do on GMRS most of the time. A band plan is a voluntary guideline (not an FCC rule) for how to use different parts of a band — which segments for FM, which for SSB, and so on.

## FM Repeater Operations

CTCSS (Continuous Tone-Coded Squelch System) is a sub-audible tone transmitted along with your voice to control whether a repeater will retransmit your signal — you already know this as "PL tones" from GMRS. DTMF tones are the touch-tone sounds your radio's keypad makes, used to send commands to repeater systems.

The "reverse" function on your radio lets you listen on the repeater's *input* frequency — useful for checking if you can hear another station directly on simplex, without the repeater. If two stations interfere with each other on the same frequency, the proper response is to negotiate continued use of the frequency.

## DMR Basics

DMR (Digital Mobile Radio) is a digital voice system that time-multiplexes two conversations into a single 12.5 kHz channel. It uses "talkgroups" — virtual channels where your signal is routed to other operators who've selected the same group. You select a talkgroup by entering its identification code. The programming information in a DMR radio is called a "code plug," which contains access information for repeaters and talkgroups. With D-STAR, you must program your call sign into the radio before transmitting.

## Q Signals

Q signals are three-letter shorthand codes from the early days of Morse code. You need to know two: **QRM** means you're receiving interference from other stations. **QSY** means you're changing frequency.

## Traffic Handling and Emergency Ops

A formal traffic message ("radiogram") has a preamble containing tracking information. The "check" in the header is the word count of the message text. In a net, the **net control station** manages all communication — you talk when they call on you. During emergencies, FCC rules still apply, but operators may go outside their normal frequency privileges when immediate safety of life or protection of property is at stake. The phonetic alphabet is used in message handling for clarity.

# 3. How Radio Waves Travel

Three exam questions. You covered the basics in the Field Manual — now add the details.

## The Basics You Already Know

Radio waves are electromagnetic waves that travel at the speed of light — about 300,000,000 meters per second. The relationship between frequency and wavelength is: **wavelength (in meters) = 300 ÷ frequency (in MHz)**. Higher frequency means shorter wavelength. A radio wave's polarization is defined by the orientation of its electric field — when your antenna is vertical, you're transmitting vertically polarized waves.

If the antennas at each end of a VHF/UHF link aren't using the same polarization (one vertical, one horizontal), the received signal strength drops significantly. For FM repeater work, use vertical polarization. For long-distance SSB and CW on VHF/UHF, horizontal polarization is the convention.

**BAND NAMES AND FREQUENCY RANGES**

HF (High Frequency): 3–30 MHz

VHF (Very High Frequency): 30–300 MHz

UHF (Ultra High Frequency): 300–3000 MHz

## VHF/UHF Quirks

VHF and UHF signals are mostly line-of-sight, but real-world reception has some surprises. **Multipath** happens when your signal bounces off buildings or terrain and arrives at the receiver via multiple paths — some paths reinforce the signal, others cancel it out. That's why VHF signal strength can vary dramatically when you move your antenna just a few feet. **Vegetation absorbs UHF and microwave signals**, leading to poor reception of weak signals through trees and brush.

## Propagation Beyond Line of Sight

Most of the time, VHF and UHF signals don't go past the horizon. But nature provides some exceptions:

**Sporadic E:** Patches of intense ionization in the E layer of the ionosphere occasionally refract VHF signals back to Earth. This can produce strong signals on 10, 6, and even 2 meters from well beyond the horizon. It's unpredictable — hence "sporadic."

**Tropospheric ducting:** Temperature inversions in the lower atmosphere can bend VHF/UHF signals along the surface, allowing regular communications out to about 300 miles. This is the propagation mode responsible for routine over-the-horizon VHF/UHF communication.

**Meteor scatter:** When a meteor burns up in the atmosphere, it leaves a brief trail of ionized gas that can reflect radio signals. Best results on 6 meters. Brief contacts — sometimes just seconds.

**Auroral backscatter:** Signals bounced off the aurora borealis come back distorted and raspy-sounding, with varying signal strength.

**Knife-edge diffraction:** Signals can bend around sharp obstacles like mountain ridges, allowing communication past obstructions.

On HF bands like 10 meters, signals can skip off the F region of the ionosphere and travel thousands of miles. The ionosphere is ionized by ultraviolet radiation from the sun, so propagation conditions follow solar cycles.

# 4. Setting Up Your Station

Two exam questions. This section is about the practical side of connecting equipment and using radio controls.

## Station Connections

An SWR meter goes **between the transmitter and the antenna** (in the feed line). An RF power meter does the same thing — it measures forward power. When connecting a transceiver to a 12-volt battery in a vehicle, the negative power return should connect at the **battery chassis ground** — not just to any random piece of metal on the car.

For digital modes, you connect a computer to your transceiver through a sound card interface. A digital mode **hotspot** is a small device that lets a nearby transceiver communicate with a digital voice or data network — it connects to the internet through a computer or phone.

To figure out how long a battery will power your equipment, divide the battery's **ampere-hour rating** by the average current draw of the equipment.

A good RF ground connection uses a **short, wide strap** — flat copper strap is best. Short and wide beats long and skinny because you want the lowest possible impedance at radio frequencies.

## Radio Controls

**Squelch** silences background noise when no signal is present — you already know this. **AGC (Automatic Gain Control)** automatically adjusts the receiver's gain to keep the audio level roughly constant as signals fade in and out. A **noise blanker** reduces impulse noise like ignition interference from car engines.

**RIT (Receiver Incremental Tuning)** lets you fine-tune your receive frequency without changing your transmit frequency — useful when an SSB signal isn't quite on your frequency. **Bandwidth filters** help reduce noise and interference: a narrower filter rejects more interference, and you should match the filter bandwidth to your operating mode. For SSB, about **2,400 Hz** gives the best signal-to-noise ratio.

Excessive microphone gain on SSB causes distorted transmitted audio. An electronic keyer assists in manual sending of Morse code.

# 5. Electricity: The Stuff That Makes It Go

Four exam questions — tied for the heaviest technical section. This is where the Field Manual left off and the real electronics learning begins.

## Voltage, Current, and Resistance

Electricity is the movement of electrons through a conductor. Three quantities describe what's happening:

**Voltage** (measured in **volts**, symbol V or E) is the electrical pressure — the force that pushes electrons through a circuit. A difference in electrical potential is what causes electrons to flow. Think of it like water pressure in a pipe.

**Current** (measured in **amperes** or amps, symbol I) is the rate of electron flow — how much charge is passing a point each second. It's like the flow rate of water in that pipe.

**Resistance** (measured in **ohms**, symbol R, with the Greek letter Ω) is how much a material opposes the flow of current. Copper wire has low resistance (good conductor). Rubber has very high resistance (good insulator). Glass, air, and most plastics are also insulators.

## AC vs. DC

**Direct current (DC)** flows in one direction — like from a battery. **Alternating current (AC)** reverses direction periodically — that's what comes out of a wall outlet. The number of complete cycles per second is the frequency, measured in hertz (Hz). A radio signal is AC at a very high frequency.

## Ohm's Law

This is the single most important formula in electronics, and it will absolutely appear on your exam:

**OHM'S LAW:  E = I × R**

Voltage (E) = Current (I) × Resistance (R)

Rearranged: I = E ÷ R  and  R = E ÷ I

**Example:** 120 volts across 80 ohms → I = 120 ÷ 80 = 1.5 amps

**Example:** 200 volts across 100 ohms → I = 200 ÷ 100 = 2 amps

**Example:** 0.5 amps through 2 ohms → E = 0.5 × 2 = 1 volt

## Power

**Power** (measured in **watts**, symbol P) is the rate at which electrical energy is used. The formula is just as simple:

**POWER:  P = E × I**

Power (watts) = Voltage (volts) × Current (amps)

Rearranged: I = P ÷ E  and  E = P ÷ I

**Example:** 13.8 V × 10 A = 138 watts

**Example:** 120 watts at 12 V → I = 120 ÷ 12 = 10 amps

## Series and Parallel Circuits

In a **series circuit**, components are connected end-to-end in a single path. The **current is the same** through all components (it has nowhere else to go), but the voltage divides across them.

In a **parallel circuit**, components are connected side-by-side across the same two points. The **voltage is the same** across all components, but the current divides among them.

Memory trick: *S*eries = *S*ame current. *P*arallel = same *P*otential (voltage).

## Metric Prefixes

Electronics uses metric prefixes constantly. The exam will ask you to convert between units.

**METRIC PREFIXES**

pico (p) = one trillionth = 0.000000000001 = ×10⁻¹²

micro (μ) = one millionth = 0.000001 = ×10⁻⁶

milli (m) = one thousandth = 0.001 = ×10⁻³

kilo (k) = one thousand = 1,000 = ×10³

mega (M) = one million = 1,000,000 = ×10⁶

giga (G) = one billion = 1,000,000,000 = ×10⁹

So 28,400 kHz = 28.400 MHz (divide by 1,000). 2,425 MHz = 2.425 GHz (divide by 1,000). 500 milliwatts = 0.5 watts. 1 kilovolt = 1,000 volts. The exam tests these conversions repeatedly — practice moving the decimal point until it's automatic.

## Decibels

Decibels (dB) express ratios of power. Instead of saying "I doubled my power," engineers say "+3 dB." The exam expects you to know just a few relationships:

**DECIBEL RULES**

+3 dB = double the power (e.g., 5 W → 10 W)

-3 dB = half the power

+10 dB = 10× the power (e.g., 20 W → 200 W)

-10 dB = one-tenth the power

dB values add: +3 dB + 3 dB = +6 dB = 4× the power

**Example:** 12 W down to 3 W = ÷4 = -6 dB (two halvings)

## Other Electrical Terms

**Capacitance** is the ability to store energy in an **electric field** — it's measured in farads (F). **Inductance** is the ability to store energy in a **magnetic field** — measured in henrys (H). **Impedance** is the total opposition to AC current flow, combining resistance and reactance — measured in ohms. Radio frequency (RF) is any frequency above about 20,000 Hz. The basic unit of frequency is the hertz (Hz), and RF is typically measured in kHz, MHz, or GHz.

# 6. Electronic Components

Four exam questions. This is where you learn the building blocks — what each part does and what its schematic symbol looks like.

## Resistors

A resistor opposes the flow of current in a DC circuit. Fixed resistors have a set value. A **potentiometer** is a variable resistor — turn the knob and the resistance changes. It's often used as a volume control. The electrical parameter a potentiometer controls is resistance.

## Capacitors

A capacitor stores energy in an electric field. Physically, it's two conductive surfaces separated by an insulator (the "dielectric"). Capacitors block DC but pass AC — that's why they're used in coupling circuits and filters.

## Inductors

An inductor stores energy in a magnetic field. It's typically constructed as a coil of wire. Inductors pass DC easily but resist changes in current — the opposite behavior of a capacitor. When you combine an inductor and a capacitor in series or parallel, you get a **resonant circuit (tuned circuit)** — it naturally selects one frequency and rejects others. This is how radios tune to specific stations.

## Semiconductors

Semiconductors are materials (usually silicon) that conduct electricity under some conditions but not others. This controllable conductivity makes all modern electronics possible.

A **diode** allows current to flow in only one direction. When used to convert AC to DC, it's called a **rectifier**. A **light-emitting diode (LED)** gives off light when current flows through it.

A **transistor** can amplify signals or act as a switch. It's a semiconductor device with three leads. The amount of amplification a transistor provides is called its **gain**.

An **integrated circuit (IC)** packs many transistors and other components into a single package. A **voltage regulator** is an IC or circuit that keeps the output voltage constant even when the input varies. A **relay** is an electrically controlled switch — a small current controls a larger one.

## Other Components

A **fuse** or circuit breaker protects a circuit by interrupting current when it gets too high. A **switch** opens and closes a circuit. An **SPDT (single-pole double-throw) switch** connects a single circuit to one of two other circuits. An SPST (single-pole single-throw) switch just opens or closes one circuit. A **transformer** transfers electrical energy between circuits using magnetic coupling — it can step voltage up or down.

Rechargeable battery chemistries include **lithium-ion** and others. A hazard of rapidly charging or discharging an unprotected battery is that it can release gases that may vent with force or catch fire.

## Shielding

A metal enclosure around electronic components provides **shielding** — it prevents unwanted RF signals from getting in or out. This is why radios come in metal cases.

## Schematic Diagrams

A schematic is a diagram that uses standard symbols to show how electronic components are connected. The exam includes three diagrams (Figures T-1, T-2, and T-3) and asks you to identify the components in them. You need to recognize the schematic symbols for: resistor (zigzag line), capacitor (two parallel lines), inductor (coiled line), battery (alternating long and short parallel lines), ground (descending horizontal lines), diode (triangle with a bar), LED (diode symbol with arrows radiating out), transistor (circle with three leads), transformer (two coils side by side with parallel lines between them), variable resistor (resistor with an arrow), switch (gap with a moving contact), and meter (circle with an M or letter inside).

**EXAM TIP: THE THREE DIAGRAMS**

The pool has three circuit diagrams labeled T-1, T-2, and T-3. Several questions ask you to

identify numbered components in these figures. You MUST study the actual diagrams —

download them from HamStudy.org or your study materials. Memorize which symbol is which.

This guide can describe them, but you need to see the pictures.

# 7. Inside the Radio

Four exam questions about how radios work, common problems, and basic test equipment.

## Station Equipment

A **transceiver** combines a receiver and transmitter in one box — that's what your GMRS radios are. A **receiver's sensitivity** describes its ability to detect the presence of a weak signal. Its **selectivity** describes its ability to discriminate between multiple signals on nearby frequencies.

An **oscillator** generates a signal at a specific frequency — it's the starting point for everything a radio does. A **mixer** converts a signal from one frequency to another. A **VFO (Variable Frequency Oscillator)** lets you tune to different frequencies. **Modulation** is the process of combining speech (or data) with an RF carrier signal.

The **PTT (Push-To-Talk)** input switches a transceiver from receive to transmit when grounded — you've built one of these for the fox transmitter. A **transverter** converts a transceiver's RF input and output to another band — like using a 2-meter radio to operate on 10 GHz. A power **amplifier** can be added to a transceiver's output to increase transmitted power. Some VHF amplifiers have a switch to select SSB or CW-FM mode — this sets the amplifier for proper operation in that mode (not the radio's mode).

A **preamplifier** is a low-noise amplifier placed between the antenna and receiver to boost weak signals before they hit the receiver. It improves sensitivity but can cause problems if strong nearby signals are also amplified.

## Common Problems

**Overloading** happens when a strong nearby signal overwhelms your receiver. Symptoms include hearing the strong station across a wide range of frequencies. Solutions: reduce RF gain, use an attenuator, or add a filter.

**RF interference to consumer electronics** (your neighbor's TV, stereo, phone) is often caused by your transmitted signal getting into inadequately shielded equipment. The first step is to check that your station is operating properly — is the SWR normal? Is your antenna system in good shape? If your station is clean, the problem is usually the consumer device's lack of shielding, and adding a filter at the affected device often helps.

**RF feedback** into a transmitter's audio circuits causes distorted or garbled transmitted audio. A **dummy load** is a non-radiating substitute for an antenna — use it when testing your transmitter so you don't cause interference.

## Feed Lines and SWR

You know what SWR is from building antennas. For the exam: **SWR (Standing Wave Ratio)** is a measure of how well a load (antenna) is matched to a transmission line. An SWR of 1:1 is a perfect match. High SWR means power is being reflected back toward your transmitter, which wastes power and can damage equipment.

Coax cable has loss — some power turns into heat before it reaches your antenna. **Loss increases with frequency**; the same cable that works fine on 2 meters might lose a lot of signal on 70 cm. RG-213 has less loss than RG-58 at any given frequency. **Air-insulated hardline** has the lowest loss of any common feed line type. An erratic, jumping SWR reading usually points to a **loose connection** in the antenna or feed line.

An **antenna tuner (coupler)** matches the impedance of the antenna system to the transceiver — it doesn't actually "tune" the antenna, it just makes the transceiver see a 50-ohm load. Common RF connectors: PL-259/SO-239 (also called "UHF connectors"), BNC, Type N, and SMA.

## Test Instruments and Soldering

A **voltmeter** measures voltage, an **ammeter** measures current, and an **ohmmeter** measures resistance. A multimeter combines all three. **Important safety rule:** when measuring in-circuit resistance with an ohmmeter, make sure the circuit is NOT powered. Connecting an ohmmeter to a powered circuit can damage the meter.

For soldering: a **cold solder joint** looks grainy or dull (not smooth and shiny) and makes an unreliable connection. Use rosin-core solder for electronics, never acid-core (that's for plumbing). A properly tinned tip and the right temperature make clean joints.

# 8. Signals, Satellites, and Digital Modes

Four exam questions. This is where ham radio gets genuinely exciting — talking through space and bouncing data around the globe.

## FM vs. SSB

You know FM from GMRS — it's the standard mode for VHF/UHF repeaters and packet radio. An FM voice signal is about 10–15 kHz wide. **SSB (Single Sideband)** is a form of **amplitude modulation** that's much narrower — only about 3 kHz. That narrower bandwidth means SSB can get through where FM can't, which is why SSB is used for long-distance (weak signal) contacts on VHF and UHF. On HF, Technicians use USB (Upper Sideband) on 10 meters.

A disadvantage of FM compared to SSB: your receiver can only decode one FM signal at a time on a given frequency. With SSB, multiple signals can coexist more easily.

Bandwidth comparison: CW (Morse code) is the narrowest at about 150 Hz. SSB voice is about 3 kHz. FM voice is about 10–15 kHz. Fast-scan TV (NTSC — that's the old analog TV standard) is the widest.

## Satellites

Amateur radio satellites are essentially repeaters in space. They have an **uplink** frequency (where you transmit up to the satellite) and a **downlink** frequency (where the satellite transmits back down). These are usually in different bands. When a satellite is described as operating in **"U/V mode,"** that means the uplink is on UHF (70 cm) and the downlink is on VHF (2 meters). Satellites commonly use SSB, FM, and CW/data modes.

Most amateur satellites are in **LEO (Low Earth Orbit)** — a few hundred miles up, with an orbital period of about 100 minutes. They're only above your horizon for a few minutes per pass, so you need to know when they're coming. **Satellite tracking programs** show the satellite's real-time position, predict pass times with azimuth and elevation data, and calculate the apparent frequency accounting for Doppler shift. The input to these programs is a set of orbital parameters called **Keplerian elements**.

**Doppler shift** is the change in observed frequency caused by relative motion between the satellite and your station — the same effect that makes a siren sound higher-pitched as it approaches. As a satellite flies toward you, the received frequency is slightly high; as it flies away, it's slightly low.

**Spin fading** is caused by the rotation of the satellite and its antennas — the signal fades in and out as the antennas point toward and away from you.

**SATELLITE ETIQUETTE**

Use only enough uplink power to make the contact. Excessive power blocks access

for other users — the satellite's AGC responds to the strongest signal and squashes

everyone else. Check: your downlink signal should be about the same strength as the

satellite's beacon.

Satellite beacons transmit **health and status information (telemetry)** about the satellite. **Anyone** — licensed or not — is permitted to receive telemetry from an amateur satellite. And any amateur with a Technician license or higher can contact the International Space Station on VHF — no special permission needed.

## Digital Modes

Digital modes send data instead of (or in addition to) voice. The big ones to know:

**CW (Morse code):** Technically a digital mode — it's on or off, dots and dashes. The oldest and still one of the most effective weak-signal modes.

**Packet radio:** Data is broken into packets, each with a header (containing the destination call sign), a checksum for error detection, and automatic repeat request (ARQ) if errors are found.

**APRS (Automatic Packet Reporting System):** Sends GPS position data, text messages, and weather data. Used for real-time tactical communications with a map showing station locations.

**PSK (Phase Shift Keying):** Modulates a signal by shifting its phase. PSK31 is popular on HF — the "31" comes from its 31-baud data rate and approximately 31 Hz bandwidth.

**FT8:** A digital mode from the WSJT-X software suite, capable of making contacts at extremely low signal-to-noise ratios. WSJT-X also supports Earth-Moon-Earth (EME) contacts, weak signal propagation beacons, and meteor scatter. You need a transceiver with a sound card interface and a computer.

**DMR (Digital Mobile Radio):** Time-multiplexes two digital voice signals on a single 12.5 kHz channel. Uses talkgroups and code plugs (covered in Chapter 2).

**Mesh networks (Broadband-Hamnet / AREDN):** Amateur-radio data networks using commercial Wi-Fi equipment with modified firmware on amateur microwave bands.

## Other Activities

**Contesting** — contacting as many stations as possible in a fixed time period. In contests, send only the minimum information needed for a valid exchange. **Grid locators** are letter-number designators assigned to geographic locations, often exchanged in VHF/UHF contests. **Radio direction finding (fox hunting)** — you've done this! A directional antenna is the key tool.

**EchoLink** and **IRLP (Internet Radio Linking Project)** connect amateur stations via the internet using Voice over IP (VoIP). IRLP requires a radio; EchoLink can be accessed from a computer or phone, but you must register your call sign and prove you're licensed. A **gateway** is a station that connects other amateur stations to the internet.

# 9. Antennas and Feed Lines

Two exam questions. You already know more about antennas than most Technician exam candidates — Yagis, Moxons, feed impedance, SWR. Here's what the exam specifically asks.

## Antenna Types

A **beam antenna** concentrates signals in one direction — your OWA Yagi is a beam antenna. A **dipole** is a half-wavelength wire antenna fed in the center. A dipole's radiation pattern is strongest **broadside** (perpendicular to the wire), with nulls off the ends. A quarter-wavelength vertical with a ground plane is called a **ground-plane antenna**.

**Antenna loading** means electrically lengthening an antenna by inserting inductors in the radiating elements — used when a full-size antenna won't fit. A rubber-duck antenna (the stubby thing on an HT) is a common example of a loaded antenna.

To raise an antenna's resonant frequency, **shorten it**. To lower the resonant frequency, lengthen it. A 5/8-wavelength whip (like the Abbree) is popular for mobile use because of its gain and low angle of radiation.

**Antenna gain** is measured in dBi (relative to an isotropic radiator) or dBd (relative to a dipole). Gain doesn't create power — it concentrates the signal in one direction by taking energy from other directions.

## Feed Lines and Connectors

The most common feed line is 50-ohm coaxial cable. Key fact: coax loss **increases with frequency** — use lower-loss cable (like RG-213 or LMR-400) for UHF and above. Weather-proof your outdoor connectors to prevent water ingress, which increases loss and causes erratic SWR readings.

# 10. Safety

Three exam questions. The Field Manual covered the big one (don't touch the antenna while transmitting). The exam goes deeper.

## Electrical Safety

The commonly accepted threshold for a dangerous electric shock is **30 volts**, and as little as **100 milliamps (0.1 amps)** flowing through the body can be fatal. Electrical current can cause tissue heating, disrupt cellular electrical functions, and cause involuntary muscle contractions.

In U.S. household wiring, the three conductors are color-coded: **black = hot, white = neutral, green = ground**. Always use three-wire grounded outlets for your station. Install **fuses or circuit breakers** to protect against overcurrent. Use a safety interlock so that high-voltage circuits are disconnected when you open equipment enclosures.

A 12-volt battery may seem safe, but **shorting its terminals can cause burns, fire, or an explosion**. Rapidly charging or discharging an unprotected battery can cause it to vent gas — a fire and explosion hazard.

## Lightning Protection

Disconnect your antenna feed lines and ground them when not in use. A **lightning arrester** on your feed line provides some protection but isn't a substitute for disconnecting during storms. Ground your antenna mast and equipment to a common ground point using heavy-gauge wire.

## Antenna Safety

When installing antennas, the biggest mechanical hazard is contact with power lines — **never** install an antenna where it could fall onto a power line or where the antenna, mast, or feed line could contact power lines during installation. Keep antennas away from overhead power lines by at least enough distance that if the antenna or support structure falls, it cannot contact the lines. Use a hard hat and safety glasses when working overhead.

For tower work: never climb alone, always use a safety harness, and ground the tower for both lightning protection and electrical safety.

## RF Exposure Safety

RF energy from your transmitter can be absorbed by your body, causing tissue heating. The FCC requires amateur stations to comply with RF exposure limits. The key factor in evaluating RF exposure is your **duty cycle** (what fraction of the time you're actually transmitting), your power output, your antenna gain, and your distance from the antenna. SSB and CW have lower average duty cycles than FM, so FM at the same power level produces more RF exposure.

The RF radiation from a transmitter is **non-ionizing** — it heats tissue but doesn't have enough energy to break molecular bonds the way X-rays or gamma rays do. To reduce exposure: increase distance from the antenna, reduce power, reduce the time you spend transmitting, and keep people away from the antenna during transmission.

# What to Do Next

You've read the walkthrough. Here's your path to a license:

**1. Drill the real questions.** Go to HamStudy.org, select the 2026–2030 Technician pool, and start working through them. The site tracks your weak areas. Aim for consistent 85%+ on practice exams before scheduling your real test.

**2. Study the three diagrams.** This guide described the schematic symbols in words, but you need to see the actual Figures T-1, T-2, and T-3. Find them in the question pool document, on HamStudy.org, or in any study guide. Several exam questions directly reference these figures.

**3. Practice the math.** Ohm's law, power formula, metric prefix conversions, and the decibel rules. These come up in multiple questions and they're free points once the formulas are automatic.

**4. Find a test session.** Search ARRL.org or HamStudy.org for exam sessions near you. Many are available online now. Bring valid ID, the FCC application fee, and your FRN (FCC Registration Number) if you have one.

**5. Get on the air.** You already have radios and antennas. Once that call sign shows up in the ULS database, you're legal. Key up and go.

**REMEMBER**

This guide is built from the 2026–2030 question pool (effective July 1, 2026 – June 30, 2030).

35 questions, 26 to pass. No minimum age. You've got this.

*— 73 —*

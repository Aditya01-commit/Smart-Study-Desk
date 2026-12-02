# IoT Smart Study Desk

### Study Behaviour and Distance Monitoring System

The IoT Smart Study Desk is an Arduino-based project designed to monitor the distance between a student and a study desk device using an HC-SR04 ultrasonic sensor.

The system provides real-time visual and audio alerts using two LEDs and a buzzer. Distance readings are transmitted to a laptop through USB serial communication, allowing integration with a live monitoring dashboard.

## Features

- Real-time distance measurement.
- Ultrasonic obstacle/proximity detection.
- 25 cm warning threshold.
- Red LED warning indicator.
- Yellow LED safe indicator.
- Active buzzer alerts.
- USB serial communication with a laptop.
- Laptop dashboard integration.

## Hardware Components

| Component | Quantity |
|---|---:|
| Arduino Uno R3 | 1 |
| HC-SR04 Ultrasonic Sensor | 1 |
| Red LED | 1 |
| Yellow LED | 1 |
| Active Buzzer (5V) | 1 |
| Resistors (220Ω–330Ω) | 2 |
| Breadboard | 1 |
| Jumper Wires | As required |
| USB Cable | 1 |
| Enclosure Box | 1 |

## Circuit Connections

| Component | Arduino Pin |
|---|---|
| HC-SR04 TRIG | D9 |
| HC-SR04 ECHO | D10 |
| Active Buzzer | D11 |
| Red LED | D13 |
| Yellow LED | D12 |

### HC-SR04 Connections

- VCC → 5V
- GND → GND
- TRIG → D9
- ECHO → D10

### LED Connections

- Red LED anode → D13 through a 220Ω–330Ω resistor.
- Yellow LED anode → D12 through a 220Ω–330Ω resistor.
- Both LED cathodes → GND.

### Buzzer Connections

- Positive → D11
- Negative → GND

## Working Principle

The HC-SR04 ultrasonic sensor measures the distance between the student and the device.

The Arduino calculates the distance using the ultrasonic echo duration and compares it with a predefined threshold of 25 cm.

| Distance | Red LED | Yellow LED | Buzzer |
|---|---|---|---|
| 25 cm or less | ON | OFF | ON |
| Above 25 cm | OFF | ON | OFF |

If the sensor does not receive an echo within the timeout period, the Arduino assigns a distance value of 999 cm.

## Software Requirements

- Arduino IDE
- Arduino Uno R3
- Visual Studio Code
- Google Chrome or Microsoft Edge for Web Serial dashboard integration

## Installation and Setup

1. Clone the repository:

   ```bash
   git clone YOUR_GITHUB_REPOSITORY_URL
   ```

2. Open the Arduino IDE.
3. Connect Arduino Uno using a USB data cable.
4. Select Arduino Uno R3 as the board.
5. Select the correct COM port.
6. Upload the Arduino program.
7. Open Serial Monitor at 9600 baud to check distance readings.

## Serial Communication

The Arduino transmits distance readings through USB serial communication.

Example:

```text
Distance: 18 cm
Distance: 22 cm
Distance: 35 cm
Distance: 999 cm
```

**Baud Rate:** 9600

## Future Scope

- Live laptop monitoring dashboard.
- Distance history and graphical representation.
- Study session duration tracking.
- Break reminders.
- CSV data logging.
- Cloud-based monitoring.
- Machine-learning-based study behaviour analysis as a possible future enhancement.

## Limitations

- The ultrasonic sensor measures distance, not actual body posture.
- The system cannot confirm whether a student is sleeping.
- Sensor placement and environmental conditions can affect readings.
- The 25 cm threshold can be adjusted according to the setup.
- The current Arduino implementation does not use artificial intelligence or machine learning.

## Project Information

**Project Name:** IoT Smart Study Desk  
**Controller:** Arduino Uno R3  

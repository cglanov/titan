Blockly.defineBlocksWithJsonArray([
  {
    "type": "move_forward",
    "message0": "Move Forward",
    "previousStatement": null,
    "nextStatement": null,
    "colour": "#4C97FF",
    "tooltip": "Move the rover 1 tile forward in its current heading."
  },
  {
    "type": "move_backward",
    "message0": "Move Backward",
    "previousStatement": null,
    "nextStatement": null,
    "colour": "#4C97FF",
    "tooltip": "Move the rover 1 tile backward."
  },
  {
    "type": "turn_left",
    "message0": "Turn Left",
    "previousStatement": null,
    "nextStatement": null,
    "colour": "#4C97FF",
    "tooltip": "Rotate the rover 90 degrees counter-clockwise."
  },
  {
    "type": "turn_right",
    "message0": "Turn Right",
    "previousStatement": null,
    "nextStatement": null,
    "colour": "#4C97FF",
    "tooltip": "Rotate the rover 90 degrees clockwise."
  },
  {
    "type": "repeat_times",
    "message0": "Repeat %1 times",
    "args0": [
      {
        "type": "input_value",
        "name": "TIMES",
        "check": "Number"
      }
    ],
    "message1": "%1",
    "args1": [
      {
        "type": "input_statement",
        "name": "DO"
      }
    ],
    "previousStatement": null,
    "nextStatement": null,
    "colour": "#FFAB19",
    "tooltip": "Repeat enclosed blocks a set number of times."
  },
  {
    "type": "forever_loop",
    "message0": "Forever",
    "message1": "%1",
    "args1": [
      {
        "type": "input_statement",
        "name": "DO"
      }
    ],
    "previousStatement": null,
    "nextStatement": null,
    "colour": "#FFAB19",
    "tooltip": "Continuously execute enclosed blocks until stopped or a hazard occurs."
  },
  {
    "type": "if_touching_lake",
    "message0": "If Touching Lake Then",
    "message1": "%1",
    "args1": [
      {
        "type": "input_statement",
        "name": "DO"
      }
    ],
    "previousStatement": null,
    "nextStatement": null,
    "colour": "#5CB1D6",
    "tooltip": "Checks if the tile directly ahead of the rover is a lake."
  },
  {
    "type": "when_key_pressed",
    "message0": "When %1 Arrow Pressed",
    "args0": [
      {
        "type": "field_dropdown",
        "name": "KEY",
        "options": [
          ["Up", "UP"],
          ["Down", "DOWN"],
          ["Left", "LEFT"],
          ["Right", "RIGHT"]
        ]
      }
    ],
    "message1": "%1",
    "args1": [
      {
        "type": "input_statement",
        "name": "DO"
      }
    ],
    "colour": "#FFBF00",
    "tooltip": "Runs enclosed blocks when the specified arrow key is pressed."
  }
]);

export const workspace = Blockly.inject('blocklyDiv', {
  toolbox: document.getElementById('toolbox'),
  theme: Blockly.Themes.Dark,
  grid: {
    spacing: 20,
    length: 3,
    colour: '#8c99cc', // Drastically lighter dot color for high visibility
    snap: true
  },
  zoom: {
    controls: true,
    wheel: true,
    startScale: 0.95
  },
  trashcan: true
});

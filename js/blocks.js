// Scratch 3.0 / Code.org inspired dark theme with rounded "cap" hats for event blocks
const titanScratchTheme = Blockly.Theme.defineTheme('titanScratch', {
  base: Blockly.Themes.Zelos || Blockly.Themes.Dark,
  blockStyles: {
    motion_blocks: {
      colourPrimary: '#4C97FF',
      colourSecondary: '#4280D7',
      colourTertiary: '#3373CC'
    },
    control_blocks: {
      colourPrimary: '#FFAB19',
      colourSecondary: '#EC9C13',
      colourTertiary: '#CF8B17'
    },
    sensor_blocks: {
      colourPrimary: '#5CB1D6',
      colourSecondary: '#47A8D1',
      colourTertiary: '#2E8EB8'
    },
    math_blocks: {
      colourPrimary: '#59C059',
      colourSecondary: '#46B946',
      colourTertiary: '#389438'
    },
    event_blocks: {
      colourPrimary: '#E6A800',
      colourSecondary: '#CC9500',
      colourTertiary: '#B38200',
      hat: 'cap'
    }
  },
  categoryStyles: {
    motion_category: { colour: '#4C97FF' },
    control_category: { colour: '#FFAB19' },
    sensor_category: { colour: '#5CB1D6' },
    math_category: { colour: '#59C059' },
    event_category: { colour: '#FFBF00' }
  },
  componentStyles: {
    workspaceBackgroundColour: '#131622',
    toolboxBackgroundColour: '#141724',
    toolboxForegroundColour: '#f0f2f8',
    flyoutBackgroundColour: '#1b2033',
    flyoutForegroundColour: '#f0f2f8',
    flyoutOpacity: 0.96,
    scrollbarColour: '#3d4669',
    scrollbarOpacity: 0.8,
    insertionMarkerColour: '#ffffff',
    insertionMarkerOpacity: 0.35
  },
  fontStyle: {
    family: "'Segoe UI', system-ui, -apple-system, sans-serif",
    weight: '600',
    size: 12
  },
  startHats: false
});

Blockly.defineBlocksWithJsonArray([
  // --- MOTION ---
  {
    "type": "move_forward",
    "message0": "Move Forward",
    "previousStatement": null,
    "nextStatement": null,
    "style": "motion_blocks",
    "tooltip": "Move the rover 1 tile forward in its current heading."
  },
  {
    "type": "move_backward",
    "message0": "Move Backward",
    "previousStatement": null,
    "nextStatement": null,
    "style": "motion_blocks",
    "tooltip": "Move the rover 1 tile backward."
  },
  {
    "type": "turn_left",
    "message0": "Turn Left",
    "previousStatement": null,
    "nextStatement": null,
    "style": "motion_blocks",
    "tooltip": "Rotate the rover 90 degrees counter-clockwise."
  },
  {
    "type": "turn_right",
    "message0": "Turn Right",
    "previousStatement": null,
    "nextStatement": null,
    "style": "motion_blocks",
    "tooltip": "Rotate the rover 90 degrees clockwise."
  },
  {
    "type": "change_x_by",
    "message0": "Change X by %1",
    "args0": [
      {
        "type": "input_value",
        "name": "DELTA",
        "check": "Number"
      }
    ],
    "inputsInline": true,
    "previousStatement": null,
    "nextStatement": null,
    "style": "motion_blocks",
    "tooltip": "Move the rover along the X coordinate by the specified number of tiles (positive or negative)."
  },
  {
    "type": "change_y_by",
    "message0": "Change Y by %1",
    "args0": [
      {
        "type": "input_value",
        "name": "DELTA",
        "check": "Number"
      }
    ],
    "inputsInline": true,
    "previousStatement": null,
    "nextStatement": null,
    "style": "motion_blocks",
    "tooltip": "Move the rover along the Y coordinate by the specified number of tiles (positive or negative)."
  },

  // --- CONTROL ---
  {
    "type": "wait_seconds",
    "message0": "Wait %1 seconds",
    "args0": [
      {
        "type": "input_value",
        "name": "SECONDS",
        "check": "Number"
      }
    ],
    "inputsInline": true,
    "previousStatement": null,
    "nextStatement": null,
    "style": "control_blocks",
    "tooltip": "Pause execution for the given number of seconds."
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
    "inputsInline": true,
    "previousStatement": null,
    "nextStatement": null,
    "style": "control_blocks",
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
    "style": "control_blocks",
    "tooltip": "Continuously execute enclosed blocks until stopped or a hazard occurs."
  },

  // --- SENSORS ---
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
    "style": "sensor_blocks",
    "tooltip": "Runs enclosed blocks if the tile directly ahead of the rover is a lake or map edge."
  },
  {
    "type": "if_touching_lake_else",
    "message0": "If Touching Lake Then",
    "message1": "%1",
    "args1": [
      {
        "type": "input_statement",
        "name": "DO"
      }
    ],
    "message2": "Else",
    "message3": "%1",
    "args3": [
      {
        "type": "input_statement",
        "name": "ELSE"
      }
    ],
    "previousStatement": null,
    "nextStatement": null,
    "style": "sensor_blocks",
    "tooltip": "Runs the first branch if a lake or map edge is directly ahead; otherwise runs the Else branch."
  },

  // --- EVENTS (Scratch / Code.org Hat Blocks) ---
  {
    "type": "when_run",
    "message0": "When Run",
    "nextStatement": null,
    "style": "event_blocks",
    "tooltip": "Starts running attached blocks when you click RUN CODE."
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
    "nextStatement": null,
    "style": "event_blocks",
    "tooltip": "Runs attached blocks whenever the specified arrow key is pressed while running."
  }
]);

export const workspace = Blockly.inject('blocklyDiv', {
  toolbox: document.getElementById('toolbox'),
  renderer: 'zelos',
  theme: titanScratchTheme,
  grid: {
    spacing: 22,
    length: 3,
    colour: '#626f9e',
    snap: true
  },
  zoom: {
    controls: true,
    wheel: true,
    startScale: 0.9
  },
  trashcan: true
});

export function openDefaultToolboxCategory() {
  const toolbox = workspace.getToolbox();
  if (!toolbox) return;
  const items = toolbox.getToolboxItems();
  if (!items || items.length === 0) return;

  const motionTab =
    items.find((item) => typeof item.getName === 'function' && item.getName() === 'Motion') ||
    items[0];

  toolbox.setSelectedItem(motionTab);
}

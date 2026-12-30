// Written by the script that cuts the recordings (public/audio/CREDITS.json says from what). Not by hand.
export const SFX_VARIANTS = {
  "step_snow": [
    "step_snow_1",
    "step_snow_2",
    "step_snow_3",
    "step_snow_4",
    "step_snow_5",
    "step_snow_6"
  ],
  "step_hard": [
    "step_hard_1",
    "step_hard_2",
    "step_hard_3",
    "step_hard_4",
    "step_hard_5",
    "step_hard_6"
  ],
  "blinker": [
    "blinker_1",
    "blinker_2"
  ],
  "car_pass": [
    "car_pass_1",
    "car_pass_2",
    "car_pass_3"
  ],
  "ooh": [
    "ooh"
  ],
  "air_pst": [
    "air_pst"
  ],
  "door_clunk": [
    "door_clunk_1",
    "door_clunk_2"
  ],
  "bus_brake": [
    "bus_brake"
  ],
  "bell": [
    "bell"
  ],
  "gate": [
    "gate_1",
    "gate_2"
  ],
  "train_door": [
    "train_door"
  ],
  "train_arrive": [
    "train_arrive"
  ],
  "train_depart": [
    "train_depart"
  ],
  "thud": [
    "thud_1",
    "thud_2",
    "thud_3"
  ],
  "slam": [
    "slam"
  ],
  "whoosh": [
    "whoosh_1",
    "whoosh_2",
    "whoosh_3"
  ],
  "glass": [
    "glass_1",
    "glass_2"
  ],
  "metal": [
    "metal_1",
    "metal_2"
  ],
  "bag": [
    "bag_1",
    "bag_2"
  ],
  "gasp": [
    "gasp"
  ]
} as const;

/** Loops are periodic with `period` seconds starting at `start` (wrap padding absorbs mp3 encoder delay). */
export const LOOPS = {
  "street": {
    "start": 0.075,
    "period": 24.0
  },
  "wind": {
    "start": 0.075,
    "period": 14.0
  },
  "bus_idle": {
    "start": 0.075,
    "period": 8.0
  },
  "bus_drive": {
    "start": 0.075,
    "period": 10.0
  },
  "station": {
    "start": 0.075,
    "period": 15.0
  },
  "crowd": {
    "start": 0.075,
    "period": 20.0
  },
  "escalator": {
    "start": 0.075,
    "period": 10.0
  },
  "train_in": {
    "start": 0.075,
    "period": 10.5
  },
  "train_ext": {
    "start": 0.075,
    "period": 4.2
  }
} as const;

export type SfxName = keyof typeof SFX_VARIANTS;
export type LoopName = keyof typeof LOOPS;

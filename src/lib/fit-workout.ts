/**
 * Zero-dependency client-side Garmin FIT binary workout encoder.
 *
 * Encodes a StructuredWorkout into a standards-compliant FIT workout file
 * (14-byte header with CRC-16, file_id message type=5, workout message
 * sport=running, workout_step messages with time/distance and mm/s speed
 * targets, and trailing 2-byte file CRC-16).
 */

import type { StructuredWorkout } from './workout-export';
import type { PaceRange } from '../types';

// FIT protocol constants
const FIT_HEADER_SIZE = 14;
const FIT_PROTOCOL_VERSION = 0x10; // Protocol 1.0 (universally supported)
const FIT_PROFILE_VERSION = 2132; // Profile 21.32
const FIT_EPOCH_OFFSET_SEC = 631065600; // 1989-12-31T00:00:00Z in Unix seconds

// FIT base types
const BASE_TYPE_ENUM = 0x00;
const BASE_TYPE_STRING = 0x07;
const BASE_TYPE_UINT16 = 0x84;
const BASE_TYPE_UINT32 = 0x86;
const BASE_TYPE_UINT32Z = 0x8c;

// FIT global message numbers
const MESG_FILE_ID = 0;
const MESG_WORKOUT = 26;
const MESG_WORKOUT_STEP = 27;

// FIT file_id constants
const FILE_TYPE_WORKOUT = 5;
const MANUFACTURER_DEVELOPMENT = 255;

// FIT sport constants
const SPORT_RUNNING = 1;

// FIT workout_step duration_type enum
export const FIT_DURATION_TIME = 0;
export const FIT_DURATION_DISTANCE = 1;
export const FIT_DURATION_OPEN = 5;
export const FIT_DURATION_REPEAT_UNTIL_STEPS_CMPLT = 6;

// FIT workout_step target_type enum
export const FIT_TARGET_SPEED = 0;
export const FIT_TARGET_HEART_RATE = 1;
export const FIT_TARGET_OPEN = 2;
export const FIT_ENUM_INVALID = 0xff;

// FIT workout_step intensity enum
export const FIT_INTENSITY_ACTIVE = 0;
export const FIT_INTENSITY_REST = 1;
export const FIT_INTENSITY_WARMUP = 2;
export const FIT_INTENSITY_COOLDOWN = 3;

const CRC_TABLE = [
  0x0000, 0xcc01, 0xd801, 0x1400, 0xf001, 0x3c00, 0x2800, 0xe401, 0xa001,
  0x6c00, 0x7800, 0xb401, 0x5000, 0x9c01, 0x8801, 0x4400,
] as const;

const utf8Encoder = new TextEncoder();

/**
 * Compute the official Garmin FIT CRC-16 checksum over a byte slice.
 */
export function fitCrc16(
  bytes: Uint8Array,
  start = 0,
  end = bytes.length,
): number {
  let crc = 0;
  for (let i = start; i < end; i++) {
    const byte = bytes[i];
    let tmp = CRC_TABLE[crc & 0xf];
    crc = (crc >> 4) & 0x0fff;
    crc = crc ^ tmp ^ CRC_TABLE[byte & 0xf];

    tmp = CRC_TABLE[crc & 0xf];
    crc = (crc >> 4) & 0x0fff;
    crc = crc ^ tmp ^ CRC_TABLE[(byte >> 4) & 0xf];
  }
  return crc & 0xffff;
}

/**
 * Convert a pace in seconds per kilometer to FIT speed in millimeters per second.
 * FIT speed scale is 1000 (1 m/s = 1000 mm/s), so speed = 1_000_000 / paceSecPerKm.
 */
export function paceSecPerKmToMmPerSec(paceSecPerKm: number): number {
  if (!Number.isFinite(paceSecPerKm) || paceSecPerKm <= 0) return 0;
  return Math.round(1_000_000 / paceSecPerKm);
}

/**
 * Convert a target pace (s/km) into a FIT speed range [low, high] in mm/s.
 * A small pace tolerance prevents constant watch alerts while keeping the target
 * centered on the prescribed pace.
 */
export function paceToSpeedRangeMmPerSec(
  paceSecPerKm: number,
  toleranceSecPerKm = 5,
): { low: number; high: number } {
  if (!Number.isFinite(paceSecPerKm) || paceSecPerKm <= 0) {
    return { low: 0, high: 0 };
  }
  const slowerPace = paceSecPerKm + toleranceSecPerKm;
  const fasterPace = Math.max(1, paceSecPerKm - toleranceSecPerKm);
  const low = paceSecPerKmToMmPerSec(slowerPace);
  const high = Math.max(low + 1, paceSecPerKmToMmPerSec(fasterPace));
  return { low, high };
}

/**
 * Encode a UTF-8 string into a fixed-length null-terminated buffer without
 * splitting multi-byte UTF-8 characters.
 */
function encodeFitString(value: string, maxBytes = 64): Uint8Array {
  const bytes: number[] = [];
  const limit = Math.max(1, maxBytes - 1); // reserve 1 byte for null terminator
  for (const ch of value) {
    const encoded = utf8Encoder.encode(ch);
    if (bytes.length + encoded.length > limit) break;
    for (const b of encoded) bytes.push(b);
  }
  bytes.push(0); // null terminator
  return new Uint8Array(bytes);
}

interface FieldDef {
  num: number;
  size: number;
  baseType: number;
}

class FitBuffer {
  private chunks: Uint8Array[] = [];
  private totalLength = 0;

  pushBytes(data: Uint8Array): void {
    this.chunks.push(data);
    this.totalLength += data.length;
  }

  pushUint8(v: number): void {
    this.pushBytes(new Uint8Array([v & 0xff]));
  }

  pushUint16LE(v: number): void {
    const buf = new Uint8Array(2);
    buf[0] = v & 0xff;
    buf[1] = (v >>> 8) & 0xff;
    this.pushBytes(buf);
  }

  pushUint32LE(v: number): void {
    const buf = new Uint8Array(4);
    buf[0] = v & 0xff;
    buf[1] = (v >>> 8) & 0xff;
    buf[2] = (v >>> 16) & 0xff;
    buf[3] = (v >>> 24) & 0xff;
    this.pushBytes(buf);
  }

  writeDefinition(
    localMesgNum: number,
    globalMesgNum: number,
    fields: readonly FieldDef[],
  ): void {
    this.pushUint8(0x40 | (localMesgNum & 0x0f));
    this.pushUint8(0x00); // reserved
    this.pushUint8(0x00); // architecture: little-endian
    this.pushUint16LE(globalMesgNum);
    this.pushUint8(fields.length);
    for (const f of fields) {
      this.pushUint8(f.num);
      this.pushUint8(f.size);
      this.pushUint8(f.baseType);
    }
  }

  toUint8Array(): Uint8Array {
    const out = new Uint8Array(this.totalLength);
    let offset = 0;
    for (const chunk of this.chunks) {
      out.set(chunk, offset);
      offset += chunk.length;
    }
    return out;
  }
}

function speedBounds(range: PaceRange) {
  return {
    low: paceSecPerKmToMmPerSec(range.maxSecPerKm),
    high: paceSecPerKmToMmPerSec(range.minSecPerKm),
  };
}

interface FitWorkoutStepRecord {
  messageIndex: number;
  durationType: number;
  durationValue: number;
  targetType: number;
  targetValue: number;
  customTargetLow: number;
  customTargetHigh: number;
  intensity: number;
}

function buildFitSteps(workout: StructuredWorkout): FitWorkoutStepRecord[] {
  if (workout.expandedSteps) {
    const intensities = {
      warmup: FIT_INTENSITY_WARMUP,
      active: FIT_INTENSITY_ACTIVE,
      rest: FIT_INTENSITY_REST,
      cooldown: FIT_INTENSITY_COOLDOWN,
    };
    return workout.steps.map((step, messageIndex) => ({
      messageIndex,
      durationType:
        step.distanceM === undefined
          ? FIT_DURATION_TIME
          : FIT_DURATION_DISTANCE,
      durationValue: Math.round(
        step.distanceM === undefined
          ? step.durationSec * 1000
          : step.distanceM * 100,
      ),
      targetType: step.paceRange ? FIT_TARGET_SPEED : FIT_TARGET_OPEN,
      targetValue: 0,
      customTargetLow: step.paceRange ? speedBounds(step.paceRange).low : 0,
      customTargetHigh: step.paceRange ? speedBounds(step.paceRange).high : 0,
      intensity: intensities[step.intensity],
    }));
  }

  const steps: FitWorkoutStepRecord[] = [];
  const pushStep = (step: Omit<FitWorkoutStepRecord, 'messageIndex'>) => {
    const index = steps.length;
    steps.push({ messageIndex: index, ...step });
    return index;
  };

  const hasEasyPace = workout.easyPaceSecPerKm > 0;
  const easyRange =
    workout.fitPaceRanges && workout.easyPaceRange
      ? speedBounds(workout.easyPaceRange)
      : hasEasyPace
        ? paceToSpeedRangeMmPerSec(workout.easyPaceSecPerKm, 10)
        : { low: 0, high: 0 };

  // 1. Warmup
  if (workout.warmupSec > 0) {
    pushStep({
      durationType: workout.warmupDistanceM
        ? FIT_DURATION_DISTANCE
        : FIT_DURATION_TIME,
      durationValue: Math.round(
        workout.warmupDistanceM
          ? workout.warmupDistanceM * 100
          : workout.warmupSec * 1000,
      ),
      targetType: hasEasyPace ? FIT_TARGET_SPEED : FIT_TARGET_OPEN,
      targetValue: 0,
      customTargetLow: easyRange.low,
      customTargetHigh: easyRange.high,
      intensity: FIT_INTENSITY_WARMUP,
    });
  }

  if (workout.groups) {
    for (const group of workout.groups) {
      const start = steps.length;
      for (const s of group.steps) {
        const range = paceToSpeedRangeMmPerSec(s.pace, 5);
        pushStep({
          durationType:
            s.meters === undefined ? FIT_DURATION_TIME : FIT_DURATION_DISTANCE,
          durationValue: Math.round(
            s.meters === undefined ? s.seconds * 1000 : s.meters * 100,
          ),
          targetType: s.hrZone ? FIT_TARGET_HEART_RATE : FIT_TARGET_SPEED,
          targetValue: s.hrZone ?? 0,
          customTargetLow: s.hrZone ? 0 : range.low,
          customTargetHigh: s.hrZone ? 0 : range.high,
          intensity:
            s.kind === 'work' ? FIT_INTENSITY_ACTIVE : FIT_INTENSITY_REST,
        });
      }
      if (group.reps > 1)
        pushStep({
          durationType: FIT_DURATION_REPEAT_UNTIL_STEPS_CMPLT,
          durationValue: start,
          targetType: FIT_ENUM_INVALID,
          targetValue: group.reps,
          customTargetLow: 0,
          customTargetHigh: 0,
          intensity: FIT_ENUM_INVALID,
        });
    }
  } else {
    // 2. Active work step
    let workDurationType = FIT_DURATION_OPEN;
    let workDurationValue = 0;
    if (workout.repDurationSec !== undefined && workout.repDurationSec > 0) {
      workDurationType = FIT_DURATION_TIME;
      workDurationValue = Math.round(workout.repDurationSec * 1000);
    } else if (workout.repDistanceM !== undefined && workout.repDistanceM > 0) {
      workDurationType = FIT_DURATION_DISTANCE;
      workDurationValue = Math.round(workout.repDistanceM * 100);
    }

    const hasWorkPace = workout.repPaceSecPerKm > 0;
    const isEasyOnly =
      workout.reps <= 1 &&
      workout.warmupSec === 0 &&
      workout.cooldownSec === 0 &&
      workout.steps.length === 1 &&
      workout.steps[0].kind === 'easy';
    const workRange =
      workout.fitPaceRanges === 'all' && workout.repPaceRange
        ? speedBounds(workout.repPaceRange)
        : hasWorkPace
          ? paceToSpeedRangeMmPerSec(
              workout.repPaceSecPerKm,
              isEasyOnly ? 10 : 5,
            )
          : { low: 0, high: 0 };

    const workStepIndex = pushStep({
      durationType: workDurationType,
      durationValue: workDurationValue,
      targetType: hasWorkPace ? FIT_TARGET_SPEED : FIT_TARGET_OPEN,
      targetValue: 0,
      customTargetLow: workRange.low,
      customTargetHigh: workRange.high,
      intensity: FIT_INTENSITY_ACTIVE,
    });

    // 3. Recovery + Repeat step (for multi-rep interval workouts)
    if (workout.reps > 1) {
      if (workout.recoverySec > 0) {
        pushStep({
          durationType: FIT_DURATION_TIME,
          durationValue: Math.round(workout.recoverySec * 1000),
          targetType: FIT_TARGET_OPEN,
          targetValue: 0,
          customTargetLow: 0,
          customTargetHigh: 0,
          intensity: FIT_INTENSITY_REST,
        });
      }

      pushStep({
        durationType: FIT_DURATION_REPEAT_UNTIL_STEPS_CMPLT,
        durationValue: workStepIndex,
        targetType: FIT_ENUM_INVALID,
        targetValue: Math.round(workout.reps),
        customTargetLow: 0,
        customTargetHigh: 0,
        intensity: FIT_ENUM_INVALID,
      });
    }
  }
  // 4. Cooldown
  if (workout.cooldownSec > 0) {
    pushStep({
      durationType: workout.cooldownDistanceM
        ? FIT_DURATION_DISTANCE
        : FIT_DURATION_TIME,
      durationValue: Math.round(
        workout.cooldownDistanceM
          ? workout.cooldownDistanceM * 100
          : workout.cooldownSec * 1000,
      ),
      targetType: hasEasyPace ? FIT_TARGET_SPEED : FIT_TARGET_OPEN,
      targetValue: 0,
      customTargetLow: easyRange.low,
      customTargetHigh: easyRange.high,
      intensity: FIT_INTENSITY_COOLDOWN,
    });
  }

  return steps;
}

/**
 * Serialize a StructuredWorkout into a valid FIT binary workout file.
 *
 * Binary FIT files intentionally remain unmarked (no site or support URL):
 * the FIT `workout` message has no standard URL or description field beyond
 * `wkt_name`, which watches display directly as the workout title.
 */
export function generateFitWorkout(
  workout: StructuredWorkout,
  options?: { timestamp?: Date },
): Uint8Array {
  const fitSteps = buildFitSteps(workout);
  const nameBytes = encodeFitString(workout.title || 'Workout', 64);
  const unixSec = Math.floor(
    (options?.timestamp ?? new Date()).getTime() / 1000,
  );
  const fitTimestamp = Math.max(0, unixSec - FIT_EPOCH_OFFSET_SEC);

  const data = new FitBuffer();

  // Message 0: file_id (global 0)
  data.writeDefinition(0, MESG_FILE_ID, [
    { num: 0, size: 1, baseType: BASE_TYPE_ENUM }, // type
    { num: 1, size: 2, baseType: BASE_TYPE_UINT16 }, // manufacturer
    { num: 2, size: 2, baseType: BASE_TYPE_UINT16 }, // product
    { num: 3, size: 4, baseType: BASE_TYPE_UINT32Z }, // serial_number
    { num: 4, size: 4, baseType: BASE_TYPE_UINT32 }, // time_created
  ]);
  data.pushUint8(0x00); // data header local 0
  data.pushUint8(FILE_TYPE_WORKOUT);
  data.pushUint16LE(MANUFACTURER_DEVELOPMENT);
  data.pushUint16LE(1);
  data.pushUint32LE(1);
  data.pushUint32LE(fitTimestamp);

  // Message 1: workout (global 26)
  data.writeDefinition(1, MESG_WORKOUT, [
    { num: 4, size: 1, baseType: BASE_TYPE_ENUM }, // sport
    { num: 6, size: 2, baseType: BASE_TYPE_UINT16 }, // num_valid_steps
    { num: 8, size: nameBytes.length, baseType: BASE_TYPE_STRING }, // wkt_name
  ]);
  data.pushUint8(0x01); // data header local 1
  data.pushUint8(SPORT_RUNNING);
  data.pushUint16LE(fitSteps.length);
  data.pushBytes(nameBytes);

  // Message 2: workout_step (global 27)
  data.writeDefinition(2, MESG_WORKOUT_STEP, [
    { num: 254, size: 2, baseType: BASE_TYPE_UINT16 }, // message_index
    { num: 1, size: 1, baseType: BASE_TYPE_ENUM }, // duration_type
    { num: 2, size: 4, baseType: BASE_TYPE_UINT32 }, // duration_value / duration_step
    { num: 3, size: 1, baseType: BASE_TYPE_ENUM }, // target_type
    { num: 4, size: 4, baseType: BASE_TYPE_UINT32 }, // target_value / repeat_steps
    { num: 5, size: 4, baseType: BASE_TYPE_UINT32 }, // custom_target_value_low
    { num: 6, size: 4, baseType: BASE_TYPE_UINT32 }, // custom_target_value_high
    { num: 7, size: 1, baseType: BASE_TYPE_ENUM }, // intensity
  ]);

  for (const step of fitSteps) {
    data.pushUint8(0x02); // data header local 2
    data.pushUint16LE(step.messageIndex);
    data.pushUint8(step.durationType);
    data.pushUint32LE(step.durationValue);
    data.pushUint8(step.targetType);
    data.pushUint32LE(step.targetValue);
    data.pushUint32LE(step.customTargetLow);
    data.pushUint32LE(step.customTargetHigh);
    data.pushUint8(step.intensity);
  }

  const dataBytes = data.toUint8Array();
  const dataSize = dataBytes.length;

  // Assemble 14-byte FIT header + data records + 2-byte trailing CRC-16
  const file = new Uint8Array(FIT_HEADER_SIZE + dataSize + 2);
  const view = new DataView(file.buffer);

  file[0] = FIT_HEADER_SIZE;
  file[1] = FIT_PROTOCOL_VERSION;
  view.setUint16(2, FIT_PROFILE_VERSION, true);
  view.setUint32(4, dataSize, true);
  // Magic ".FIT"
  file[8] = 0x2e; // '.'
  file[9] = 0x46; // 'F'
  file[10] = 0x49; // 'I'
  file[11] = 0x54; // 'T'

  const headerCrc = fitCrc16(file, 0, 12);
  view.setUint16(12, headerCrc, true);

  file.set(dataBytes, FIT_HEADER_SIZE);

  const fileCrc = fitCrc16(file, 0, FIT_HEADER_SIZE + dataSize);
  view.setUint16(FIT_HEADER_SIZE + dataSize, fileCrc, true);

  return file;
}

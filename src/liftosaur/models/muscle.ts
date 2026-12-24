import { ISettings, IMuscle, IScreenMuscle, screenMuscles } from "../types";


const screenMuscleToMuscleMapping: Record<IScreenMuscle, IMuscle[]> = {
  chest: ["Pectoralis Major Clavicular Head", "Pectoralis Major Sternal Head"],
  lats: ["Latissimus Dorsi", "Teres Major"],
  upperBack: ["Trapezius Middle Fibers", "Trapezius Lower Fibers"],
  frontDelts: ["Deltoid Anterior"],
  sideDelts: ["Deltoid Lateral"],
  rearDelts: ["Deltoid Posterior"],
  biceps: ["Biceps Brachii", "Brachialis", "Brachioradialis"],
  triceps: ["Triceps Brachii"],
  quadriceps: ["Quadriceps"],
  hamstrings: ["Hamstrings"],
  glutes: ["Gluteus Maximus"],
  calves: ["Gastrocnemius", "Soleus"],
  abs: ["Rectus Abdominis"],
  upperTraps: ["Trapezius Upper Fibers", "Levator Scapulae"],
  lowerBack: ["Erector Spinae"],
  neck: ["Sternocleidomastoid", "Splenius"],
  rotatorCuff: ["Infraspinatus", "Teres Minor"],
  forearmFlexors: ["Wrist Flexors"],
  forearmExtensors: ["Wrist Extensors"],
  obliques: ["Obliques"],
  hipFlexors: ["Iliopsoas", "Sartorius"],
  abductors: ["Gluteus Medius", "Tensor Fasciae Latae"],
  adductors: ["Adductor Magnus", "Adductor Brevis", "Adductor Longus", "Pectineous"],
};


export const Muscle_groupsWithDefaultRange: IScreenMuscle[] = [
  "chest",
  "lats",
  "upperBack",
  "frontDelts",
  "sideDelts",
  "rearDelts",
  "biceps",
  "triceps",
  "quadriceps",
  "hamstrings",
  "glutes",
  "calves",
  "abs",
];


export function Muscle_getScreenMusclesFromMuscle(muscle: IMuscle, settings: ISettings): (IScreenMuscle | string)[] {
  const availableMuscleGroups = Muscle_getAvailableMuscleGroups(settings);
  const matchingMuscleGroups = availableMuscleGroups.filter((mg) => {
    const muscles = settings.muscleGroups.data[mg]?.muscles ?? screenMuscleToMuscleMapping[mg as IScreenMuscle] ?? [];
    return muscles.includes(muscle);
  });
  return matchingMuscleGroups;
}


export function Muscle_getAvailableMuscleGroups(settings: ISettings): IScreenMuscle[] {
  return [
    ...screenMuscles.filter((sm) => !settings.muscleGroups.data[sm]?.isHidden),
    ...Object.keys(settings.muscleGroups.data).filter((k) => !(screenMuscles as readonly string[]).includes(k)),
  ];
}

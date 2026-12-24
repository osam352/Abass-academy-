export type SceneType = "capsule" | "kinetic" | "cards" | "compare" | "device";
export type VideoStyle = "cinematic" | "blackboard" | "story";
export type Ratio = "16:9" | "9:16";

export type Scene = {
  id: string;
  type: SceneType;
  title: string;
  text: string;
  subtitle: string;
  icon: string;
  duration: number;
  /** بنود الأمثلة/المقارنة/اختيارات السؤال، والزوج يُكتب «أ ← ب» أو «أ | ب». */
  items: string[];
  /** عناوين أعمدة المقارنة (عمودان). */
  headers: string[];
};

export type Storyboard = {
  title: string;
  hook: string;
  script: string;
  style: VideoStyle;
  ratio: Ratio;
  scenes: Scene[];
};

export type Project = {
  id: string;
  title: string;
  style: VideoStyle;
  ratio: Ratio;
  updated_at?: string;
  data: Storyboard;
};

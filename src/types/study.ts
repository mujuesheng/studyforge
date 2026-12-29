export interface RegionAnnotation {
  id: string;
  slideId: string;
  courseId: string;
  bbox: { x: number; y: number; w: number; h: number };
  selectedLabel: string;
  question: string;
  answer: string;
  miniPractice: {
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  };
  videoBookmark?: {
    platform: 'B站' | '抖音';
    title: string;
    upName: string;
    duration: string;
    searchUrl: string;
  };
  createdAt: string;
}

export type QuestionType = '单选' | '多选' | '填空' | '判断' | '简答' | '综合大题';

export interface ExamOptionReason {
  letter: string;
  isCorrect: boolean;
  reason: string;
}

export interface ExamCramAnswer {
  kind: 'objective' | 'big';
  shortAnswer: string;
  oneLineReason?: string;
  optionReasons?: ExamOptionReason[];
  quickTrick?: string;
  triggers?: string[];
  steps?: string[];
  template?: string;
  watchout?: string | null;
}

export interface QuizImageItem {
  src: string;
  caption?: string;
}

export interface ExamQuestion {
  id: string;
  courseId: string;
  chapter: string;
  knowledgePoint: string;
  type: QuestionType;
  sourceTag: '往年真题专栏' | '考点模拟练习' | '老师作业原题' | '官方考纲母题' | 'AI同源变式题' | '经典教材母题' | '智慧树习题';
  schoolBadge: string;
  stem: string;
  stemImages?: QuizImageItem[];
  options?: string[];
  correctAnswer: string;
  answerImages?: QuizImageItem[];
  analysis: string;
  videoQuery?: string;
  douyinQuery?: string;
  formulaGuide?: {
    why?: string;
    formula: string;
    variables: {
      symbol: string;
      value?: string;
      source?: 'given' | 'derived' | 'constant';
      meaning: string;
    }[];
  };
  stepByStep?: string[];
  examMode?: ExamCramAnswer;
  sourceRef?: {
    pptDeckId?: string;
    pptPage?: number;
    pptLabel?: string;
    pptLineIndices?: number[];
    pptHighlightTerms?: string[];
    guideDocId?: string;
    guideChapterId?: string;
    guideSectionId?: string;
    guideBlockIndices?: number[];
    guideTableRowIndices?: number[];
    guideHighlightTerms?: string[];
    guideKeyword?: string;
    guideLabel?: string;
  };
}

export interface GuideJumpTarget {
  docId: string;
  chapterId?: string;
  sectionId?: string;
  blockIndices?: number[];
  tableRowIndices?: number[];
  highlightTerms?: string[];
  keyword?: string;
  questionLabel?: string;
  nonce?: number;
}

export interface SlideJumpTarget {
  deckId: string;
  page: number;
  lineIndices?: number[];
  highlightTerms?: string[];
  questionLabel?: string;
  nonce?: number;
}

export interface VideoTopicItem {
  chapter: string;
  tag: string;
  title: string;
  keywords: string[];
  bilibiliQuery: string;
  douyinQuery: string;
  tip: string;
}

export interface BigTopicCategoryRule {
  label: string;
  keywords?: string[];
  questionIds?: string[];
}

export type DrawStudioKind = 'os' | 'cn' | 'se' | 'none';

export interface CourseManifestItem {
  id: string;
  name: string;
  shortName?: string;
  guideFile: string;
  quizFile: string;
  deckFile?: string | null;
  deckTabLabel?: string;
  deckBadge?: string;
  videoFile?: string | null;
  drawStudio?: DrawStudioKind;
  searchPlaceholder?: string;
  defaultGuideCount?: number;
  questionCount?: number;
  bigTopicCategories?: BigTopicCategoryRule[];
}

export interface CoursesManifest {
  schemaVersion: number;
  defaultCourseId: string;
  courses: CourseManifestItem[];
}

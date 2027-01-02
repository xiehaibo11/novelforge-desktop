import type { WriterSkillSource, WriterSkillTab } from '../schema/writerSkill';
import { GUIDES_COURSES } from './coursesGuides';
import { WRITING_COURSES } from './coursesWriting';

export type CourseRow = readonly [
  id: string, title: string, tab: WriterSkillTab, material: NonNullable<WriterSkillSource['material']>,
  skillIds: readonly string[],
];

export interface ClassroomCourse extends WriterSkillSource {
  readonly id: string;
  readonly tab: WriterSkillTab;
  readonly material: NonNullable<WriterSkillSource['material']>;
  readonly skillIds: readonly string[];
}

// 公开课堂五个栏目按文章 ID 去重。视频仅记录公开配文或简介，专访经验不作发布门槛。
export const COURSE_SNAPSHOT_DATE = '2027-01-02';
export const CLASSROOM_COURSES: readonly ClassroomCourse[] = [...WRITING_COURSES, ...GUIDES_COURSES].map(
  ([id, title, tab, material, skillIds]) => ({
    id, title, tab, material, skillIds, link: 'https://fanqienovel.com/writer/zone/article/' + id,
  }),
);

export function sourcesFor(skillId: string): readonly WriterSkillSource[] {
  const current: WriterSkillSource[] = CLASSROOM_COURSES.filter((course) => course.skillIds.includes(skillId));
  // 保留旧版额外的参考资料，不计入当前课堂课程数。
  if (skillId === 'fq-duanguishi-xingshi') current.push({
    title: '短故事发文签约保姆级教程', material: '历史参考',
    link: 'https://fanqienovel.com/writer/zone/article/7409917439607062553',
  });
  return current;
}

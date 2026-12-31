// 每个测试文件开跑前注入 Node 版宿主能力；正式环境由界面入口注入 Tauri 版。
import { setPlatform } from '../src/main/platform';
import { createNodePlatform } from '../src/main/platform/node';

setPlatform(createNodePlatform());

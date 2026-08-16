<template>
  <PanelCard title="宗门/势力" icon="fortress">
    <div class="sect-shell">
      <header class="sect-hero">
        <div class="sect-seal" aria-hidden="true">
          <img v-if="logoUrl && !logoFailed" :src="logoUrl" alt="" @error="logoFailed = true" />
          <span v-else>{{ sealText }}</span>
        </div>
        <div class="sect-title">
          <div class="sect-kicker">
            <span>{{ sourceLabel }}</span>
            <span v-if="displayRole && displayRole !== '无'" class="rank-badge">{{ displayRole }}</span>
            <button v-if="canEditLeaderTitle" type="button" class="feature-edit title-edit" @click="openLeaderTitleEditor">改称谓</button>
          </div>
          <h2>{{ sectName }}</h2>
          <p>{{ heroSubtitle }}</p>
        </div>
        <div class="fame-orbit" :style="{ '--fame': `${fame}%` }">
          <strong>{{ fame }}</strong>
          <span>{{ fameLabel }}</span>
        </div>
      </header>

      <nav class="sect-tabs" role="tablist" aria-label="宗门或势力功能">
        <button
          v-for="tab in subTabs"
          :key="tab.key"
          type="button"
          role="tab"
          :aria-selected="activeTab === tab.key"
          :class="{ active: activeTab === tab.key }"
          @click="activeTab = tab.key"
        >
          <Icon :name="tab.icon" :size="14" />
          <span>{{ tab.label }}</span>
          <span v-if="tab.count != null" class="mini-count">{{ tab.count }}</span>
        </button>
      </nav>

      <section v-if="activeTab === 'overview'" class="sect-page overview-page" role="tabpanel">
        <div class="metric-grid">
          <article>
            <span>个人声望</span>
            <strong>{{ personalFame }}</strong>
            <small>{{ personalFameLabel }}</small>
          </article>
          <article>
            <span>{{ organizationType === '宗门' ? '宗门贡献' : '组织贡献' }}</span>
            <strong>{{ formatNumber(data.主角.宗门贡献) }}</strong>
            <small>个人可用贡献</small>
          </article>
          <article>
            <span>个人灵石</span>
            <strong>{{ personalStoneSummary }}</strong>
            <small>四档独立持有</small>
          </article>
          <article>
            <span>建设资金</span>
            <strong>{{ formatNumber(constructionFund) }}</strong>
            <small>仅用于组织建设</small>
          </article>
          <article>
            <span>组织规模</span>
            <strong>{{ scaleLabel }}</strong>
            <small>{{ populationLabel }}</small>
          </article>
        </div>

        <div class="overview-grid">
          <article class="info-block">
            <div class="block-title"><span><Icon name="scroll" :size="14" />组织根基</span><button v-if="canEditFoundation" type="button" class="feature-edit foundation-edit" @click="openFoundationEditor">编辑</button></div>
            <dl>
              <div><dt>理念</dt><dd>{{ overview.理念 }}</dd></div>
              <div><dt>所在地域</dt><dd>{{ overview.所在地域 }}</dd></div>
              <div><dt>主要驻地</dt><dd>{{ overview.主要驻地 }}</dd></div>
              <div v-if="overview.灵脉品级"><dt>灵脉</dt><dd>{{ overview.灵脉品级 }}</dd></div>
            </dl>
          </article>

          <article class="info-block status-block">
            <div class="block-title"><Icon name="wind" :size="14" />组织近况</div>
            <p>{{ sect?.现状 || '当前没有需要通报的组织动向。' }}</p>
            <div v-if="sect?.最近建设" class="receipt">
              <span>最近建设</span>
              <p>{{ sect.最近建设 }}</p>
            </div>
            <div v-else class="receipt muted">
              <span>最近建设</span>
              <p>尚无建设回执。</p>
            </div>
          </article>
        </div>

        <article class="feature-banner">
          <div class="feature-glyph"><Icon name="fortress" :size="24" /></div>
          <div>
            <span>唯一特色建筑</span>
            <h3>{{ feature.name }}</h3>
            <p>{{ feature.purpose }}</p>
          </div>
          <small>{{ feature.type }}</small>
          <button v-if="canEditFeature" type="button" class="feature-edit" @click="openFeatureEditor">编辑名称与功能</button>
        </article>
      </section>

      <section v-else-if="activeTab === 'domain'" class="sect-page domain-page" role="tabpanel">
        <div class="domain-layout">
          <div v-if="architectureMode === 'sect'" class="sect-art-column">
            <div class="sect-art-title" :aria-label="`宗门：${sectName}`">
              <span class="sect-art-title-ornament" aria-hidden="true">☾ · ✦</span>
              <i aria-hidden="true"></i>
              <strong>{{ sectName }}</strong>
              <i aria-hidden="true"></i>
              <span class="sect-art-title-ornament" aria-hidden="true">✦ · ☽</span>
              <button
                v-if="!sectIllustrationUrl"
                type="button"
                class="sect-art-title-add"
                aria-label="添加宗门立绘"
                title="添加宗门立绘"
                @click="editingSectIllustration = true"
              ><Icon name="plus" :size="12" /></button>
            </div>
            <figure v-if="sectIllustrationUrl" class="sect-illustration" :style="{ '--sect-art-ratio': illustrationRatio }">
              <img
                v-if="!sectIllustrationFailed"
                :src="sectIllustrationUrl"
                :alt="`${sectName}宗门立绘`"
                @load="onSectIllustrationLoad"
                @error="sectIllustrationFailed = true"
              />
              <div v-else class="sect-illustration-empty"><strong>{{ sectName }}</strong></div>
              <button
                type="button"
                class="sect-illustration-edit"
                :title="hasCustomSectIllustration ? '管理宗门图集' : '添加宗门立绘'"
                @click="editingSectIllustration = true"
              >
                <Icon :name="sectIllustrationUrl ? 'eye' : 'plus'" :size="14" />
              </button>
            </figure>

            <section v-if="sectIllustrations.length > 1" class="sect-art-gallery" aria-label="宗门备选立绘">
              <header><span>宗门图集</span><small>{{ sectIllustrations.length }} 幅</small></header>
              <div class="sect-art-gallery-grid">
                <button
                  v-for="(url, index) in sectIllustrations"
                  :key="`${index}:${url}`"
                  type="button"
                  :class="{ active: index === selectedSectIllustrationIndex }"
                  :aria-label="`切换至第 ${index + 1} 幅宗门立绘`"
                  :aria-pressed="index === selectedSectIllustrationIndex"
                  @click="selectSectIllustration(index)"
                >
                  <img :src="url" alt="" />
                  <span>{{ index + 1 }}</span>
                </button>
              </div>
            </section>
          </div>

          <div
            v-else
            class="organization-chart"
            :data-mode="architectureMode"
            :aria-label="architectureTitle"
          >
            <div class="organization-chart-heading">
              <span>{{ architectureEyebrow }}</span>
              <strong>{{ architectureTitle }}</strong>
              <p>{{ architectureDescription }}</p>
            </div>
            <div class="organization-links" aria-hidden="true"></div>
            <button
              v-for="(node, index) in organizationNodes"
              :key="node.key"
              type="button"
              class="organization-node"
              :class="{ active: selectedZone === node.key, central: index === 0 }"
              :style="organizationNodePosition(index)"
              :aria-pressed="selectedZone === node.key"
              @click="selectedZone = node.key"
            >
              <span>{{ node.label }}</span>
              <small>{{ nodeCaption(index) }}</small>
            </button>
          </div>

          <article class="zone-detail" aria-live="polite">
            <nav v-if="architectureMode === 'sect'" class="zone-selector" aria-label="宗门区域">
              <button
                v-for="zone in domainZones"
                :key="zone.key"
                type="button"
                :class="{ active: selectedZone === zone.key, feature: zone.key === '特色建筑' }"
                :aria-pressed="selectedZone === zone.key"
                @click="selectedZone = zone.key"
              >
                <Icon :name="zone.icon" :size="13" />
                <span>{{ zone.short }}</span>
              </button>
            </nav>
            <div class="zone-detail-head" :class="{ compact: architectureMode === 'sect' }">
              <div>
                <span>{{ architectureMode === 'sect' ? '当前区域' : '当前查看' }}</span>
                <h3>{{ selectedArchitectureInfo.label }}</h3>
              </div>
              <span v-if="architectureMode === 'sect'">{{ selectedArchitectureInfo.buildings.length }}处记录</span>
              <span v-else>{{ organizationType }}</span>
            </div>
            <p>{{ selectedArchitectureInfo.description }}</p>
            <ul v-if="selectedArchitectureInfo.buildings.length">
              <li v-for="building in selectedArchitectureInfo.buildings" :key="building.name">
                <span>{{ building.name }}</span>
                <small>Lv.{{ building.level }} · {{ building.state }}</small>
              </li>
            </ul>
            <div v-else-if="architectureMode === 'sect'" class="zone-empty">此区域尚无已落入变量的建设记录。</div>
            <div v-else class="zone-empty">组织架构来自世界书固定设定，不写入动态变量。</div>

            <section class="personnel-chart" aria-label="当前人员架构">
              <div class="personnel-heading">
                <div>
                  <span>动态人事</span>
                  <h4>当前人员架构</h4>
                </div>
                <small>{{ personnelRows.length }}席具名</small>
              </div>
              <ol v-if="personnelRows.length" class="personnel-tree">
                <li
                  v-for="person in personnelRows"
                  :key="`${person.kind}:${person.name}:${person.role}`"
                  :class="`personnel-${person.kind}`"
                >
                  <span class="personnel-node" aria-hidden="true"></span>
                  <div>
                    <small>{{ person.role }}</small>
                    <strong>{{ person.name }}</strong>
                  </div>
                  <em>{{ person.status }}</em>
                </li>
              </ol>
              <p v-else class="personnel-empty">尚未形成具名人员记录。</p>
              <p class="personnel-note">仅记录最高负责人、重要职位玩家与具名核心成员；无名长老及普通门人不占变量。</p>
            </section>
          </article>
        </div>
      </section>

      <section v-else-if="activeTab === 'build'" class="sect-page build-page" role="tabpanel">
        <div class="build-toolbar">
          <div>
            <span>{{ facilityTabLabel }}管理</span>
            <p>可见目录来自世界书与核心脚本；当前职位只可操作职责覆盖的项目。</p>
          </div>
          <div class="stone-balance" title="建设只消耗建设资金">
            <Icon name="gem" :size="15" />
            <span>建设资金 {{ formatNumber(constructionFund) }}</span>
          </div>
        </div>

        <div v-if="!sectApi" class="dependency-warning" role="status">
          <Icon name="warning" :size="16" />
          组织核心脚本尚未加载，当前只能查看记录，不能执行{{ facilityActionNoun }}。
        </div>

        <section v-else class="fund-console" aria-label="组织建设资金">
          <div class="fund-summary">
            <div>
              <span>个人可用</span>
              <strong>{{ formatNumber(selectedStoneBalance) }} {{ contributionGrade }}</strong>
            </div>
            <div><span>月度预计</span><strong>+{{ formatNumber(monthlyIncome) }}</strong></div>
          </div>
          <label>
            <span>个人注资</span>
            <div class="contribution-input">
              <select v-model="contributionGrade" aria-label="注资灵石品级" :disabled="fundBusy">
                <option v-for="grade in spiritStoneGrades" :key="grade" :value="grade">{{ grade }}</option>
              </select>
              <input
                v-model="contributionAmount"
                type="number"
                min="1"
                step="1"
                inputmode="numeric"
                :placeholder="`输入${contributionGrade}数量`"
                :disabled="fundBusy"
              />
            </div>
          </label>
          <button type="button" :disabled="fundBusy || !validContributionAmount" @click="contributeFunds">
            {{ fundBusy ? '结算中…' : '注入建设资金' }}
          </button>
          <button type="button" :disabled="fundBusy || !hasMonthlySettlement" @click="settleMonthlyIncome">
            结算月度事务
          </button>
        </section>

        <section v-if="sect?.资金流水?.length" class="fund-ledger" aria-label="最近资金流水">
          <div class="fund-ledger-title">最近资金流水</div>
          <div v-for="(entry, index) in [...sect.资金流水].reverse().slice(0, 5)" :key="`${entry.时间}-${index}`" class="fund-ledger-row">
            <span>{{ entry.时间 }}</span>
            <strong>{{ entry.类型 }}</strong>
            <span class="fund-ledger-source">{{ entry.来源 }}</span>
            <b :data-positive="entry.金额 > 0">{{ formatSignedNumber(entry.金额) }}</b>
            <small>余额 {{ formatNumber(entry.余额) }}</small>
          </div>
        </section>

        <div class="building-grid">
          <article v-for="building in buildingCards" :key="building.id" class="building-card" :data-state="building.state">
            <div class="building-head">
              <span class="building-icon"><Icon :name="building.icon" :size="16" /></span>
              <div>
                <h3>{{ building.displayName }}</h3>
                <small>{{ building.area }}</small>
              </div>
              <span class="level-chip">Lv.{{ building.level }}/5</span>
            </div>
            <div class="level-track" aria-hidden="true">
              <i v-for="n in 5" :key="n" :class="{ filled: n <= building.level }"></i>
            </div>
            <div class="building-meta">
              <span>{{ building.state }}</span>
              <span v-if="building.nextCost != null">下一级 {{ formatNumber(building.nextCost) }}</span>
              <span v-else>暂不可建设</span>
            </div>
            <p class="building-description">{{ building.description }}</p>
            <p class="building-effect"><strong>当前：</strong>{{ building.currentFact }}</p>
            <p v-if="building.nextFact" class="building-effect next"><strong>下一级：</strong>{{ building.nextFact }}</p>
            <button
              type="button"
              :disabled="!building.canBuild || buildBusy"
              :title="building.reason"
              @click="openBuildConfirm(building)"
            >
              {{ building.actionLabel }}
            </button>
            <p v-if="!building.canBuild" class="build-reason">{{ building.reason }}</p>
          </article>
        </div>
      </section>

      <section v-else class="sect-page relations-page" role="tabpanel">
        <div class="relation-summary">
          <div>
            <span>势力关系</span>
            <p>聊天中的动态记录优先；未发生变化的关系沿用世界书基线。</p>
          </div>
          <span>{{ relationRows.length }}组</span>
        </div>

        <div v-if="relationRows.length" class="relation-list">
          <article v-for="relation in relationRows" :key="relation.key">
            <div class="relation-line">
              <span class="relation-target">{{ relation.target }}</span>
              <span class="relation-tier" :data-tone="relation.tone">{{ relation.tier }}</span>
              <strong v-if="relation.value != null">{{ relation.value > 0 ? '+' : '' }}{{ relation.value }}</strong>
              <small>{{ relation.source }}</small>
            </div>
            <div class="relation-axis" :aria-label="`${relation.target}关系${relation.tier}`">
              <i></i>
              <b :style="{ left: relation.axisPosition }"></b>
            </div>
            <p>{{ relation.reason }}</p>
          </article>
        </div>
        <div v-else class="empty-state">
          <Icon name="wind" :size="22" />
          <strong>暂无可读取的组织关系</strong>
          <span>自建组织会在产生外交事件后建立动态关系记录。</span>
        </div>
      </section>

      <SectPortraitModal
        v-if="editingSectIllustration"
        :sect-name="sectName"
        :default-urls="getDefaultSectPortraits(sectName, configuredSectIllustration)"
        @changed="onSectIllustrationChanged"
        @close="editingSectIllustration = false"
      />
    </div>

    <div v-if="confirmingBuild" class="confirm-layer" role="presentation" @click.self="closeBuildConfirm">
      <section
        ref="confirmDialog"
        class="confirm-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sect-build-dialog-title"
        @keydown="onDialogKeydown"
      >
        <button class="dialog-close" type="button" aria-label="关闭确认弹窗" @click="closeBuildConfirm">
          <Icon name="close" :size="16" />
        </button>
        <span class="dialog-kicker">{{ facilityTabLabel }}操作确认</span>
        <h3 id="sect-build-dialog-title">{{ confirmingBuild.actionLabel }}「{{ confirmingBuild.displayName }}」</h3>
        <dl>
          <div><dt>目标等级</dt><dd>Lv.{{ confirmingBuild.level + 1 }}</dd></div>
          <div><dt>消耗建设资金</dt><dd>{{ formatNumber(confirmingBuild.nextCost ?? 0) }} 下品</dd></div>
          <div><dt>建设区域</dt><dd>{{ confirmingBuild.area }}</dd></div>
        </dl>
        <p>确认后将直接写入当前最新消息楼层，并从组织建设资金中扣款。</p>
        <div class="dialog-actions">
          <button type="button" @click="closeBuildConfirm">暂不建设</button>
          <button ref="confirmButton" type="button" class="primary" :disabled="buildBusy" @click="confirmBuild">
            {{ buildBusy ? '天道结算中…' : '确认建设' }}
          </button>
        </div>
      </section>
    </div>

    <div v-if="editingFeature" class="confirm-layer" role="presentation" @click.self="closeFeatureEditor">
      <section ref="featureDialog" class="confirm-dialog feature-dialog" role="dialog" aria-modal="true" aria-labelledby="sect-feature-dialog-title" @keydown="onFeatureDialogKeydown">
        <button class="dialog-close" type="button" aria-label="关闭特色建筑编辑弹窗" @click="closeFeatureEditor"><Icon name="close" :size="16" /></button>
        <span class="dialog-kicker">自建宗门设置</span>
        <h3 id="sect-feature-dialog-title">编辑特色建筑</h3>
        <label class="feature-field">名称<input v-model="featureDraftName" maxlength="30" :disabled="featureBusy" /></label>
        <label class="feature-field">功能<textarea v-model="featureDraftPurpose" maxlength="180" rows="4" :disabled="featureBusy"></textarea></label>
        <p>仅写入当前自建宗门；世界书默认势力不可编辑。名称变更会保留已有特色建筑等级与状态。</p>
        <div class="dialog-actions">
          <button type="button" :disabled="featureBusy" @click="closeFeatureEditor">取消</button>
          <button ref="featureSaveButton" type="button" class="primary" :disabled="featureBusy || !featureDraftName.trim() || !featureDraftPurpose.trim()" @click="saveFeatureEditor">{{ featureBusy ? '写入中…' : '保存特色建筑' }}</button>
        </div>
      </section>
    </div>

    <div v-if="editingLeaderTitle" class="confirm-layer" role="presentation" @click.self="closeLeaderTitleEditor">
      <section ref="leaderTitleDialog" class="confirm-dialog feature-dialog" role="dialog" aria-modal="true" aria-labelledby="sect-title-dialog-title" @keydown="onLeaderTitleDialogKeydown">
        <button class="dialog-close" type="button" aria-label="关闭称谓编辑弹窗" @click="closeLeaderTitleEditor"><Icon name="close" :size="16" /></button>
        <span class="dialog-kicker">自建组织设置</span>
        <h3 id="sect-title-dialog-title">编辑对外最高称谓</h3>
        <label class="feature-field">称谓<input v-model="leaderTitleDraft" maxlength="12" :placeholder="defaultLeaderTitle" :disabled="leaderTitleBusy" /></label>
        <p>默认按组织名称推导；留空即恢复默认。该称谓只用于正文与界面展示，建设权限仍由内部标准职位判定。</p>
        <div class="dialog-actions">
          <button type="button" :disabled="leaderTitleBusy" @click="closeLeaderTitleEditor">取消</button>
          <button ref="leaderTitleSaveButton" type="button" class="primary" :disabled="leaderTitleBusy" @click="saveLeaderTitleEditor">{{ leaderTitleBusy ? '写入中…' : '保存称谓' }}</button>
        </div>
      </section>
    </div>

    <div v-if="editingFoundation" class="confirm-layer" role="presentation" @click.self="closeFoundationEditor">
      <section ref="foundationDialog" class="confirm-dialog feature-dialog foundation-dialog" role="dialog" aria-modal="true" aria-labelledby="sect-foundation-dialog-title" @keydown="onFoundationDialogKeydown">
        <button class="dialog-close" type="button" aria-label="关闭组织根基编辑弹窗" @click="closeFoundationEditor"><Icon name="close" :size="16" /></button>
        <span class="dialog-kicker">自建宗门设置</span>
        <h3 id="sect-foundation-dialog-title">编辑组织根基</h3>
        <label class="feature-field">理念<textarea v-model="foundationDraft.理念" maxlength="180" rows="3" :disabled="foundationBusy"></textarea></label>
        <label class="feature-field">所在地域<input v-model="foundationDraft.所在地域" maxlength="80" :disabled="foundationBusy" /></label>
        <label class="feature-field">主要驻地<input v-model="foundationDraft.主要驻地" maxlength="80" :disabled="foundationBusy" /></label>
        <label class="feature-field">灵脉品级（可留空）<input v-model="foundationDraft.灵脉品级" maxlength="30" :disabled="foundationBusy" /></label>
        <p>仅写入当前自建宗门的根基资料；世界书既有势力不可编辑。</p>
        <div class="dialog-actions">
          <button type="button" :disabled="foundationBusy" @click="closeFoundationEditor">取消</button>
          <button ref="foundationSaveButton" type="button" class="primary" :disabled="foundationBusy || !foundationDraft.理念.trim() || !foundationDraft.所在地域.trim() || !foundationDraft.主要驻地.trim()" @click="saveFoundationEditor">{{ foundationBusy ? '写入中…' : '保存组织根基' }}</button>
        </div>
      </section>
    </div>

    <div v-if="notice" class="sect-notice" :data-kind="notice.kind" role="status" aria-live="polite">
      <Icon :name="notice.kind === 'error' ? 'warning' : 'spark'" :size="15" />
      <span>{{ notice.text }}</span>
      <button type="button" aria-label="关闭提示" @click="notice = null"><Icon name="close" :size="13" /></button>
    </div>
  </PanelCard>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import Icon from './Icon.vue';
import SectPortraitModal from './SectPortraitModal.vue';
import {
  getCustomSectPortraits,
  getDefaultSectPortraits,
  getSectPortraitIndex,
  getSectPortraits,
  getSectPortraitUrl,
  setSectPortraitIndex,
} from '../sectPortraitService';
import PanelCard from './PanelCard.vue';
import type { StatData, 宗门建筑 } from '../store';
// 固定宗门/势力事实只维护在统一组织索引；Vite构建时将所需只读资料打入界面。
import { fixedOrganizationByName } from '../../宗门系统/fixed-organizations.mjs';
import { fixedLeadershipByName } from '../../宗门系统/organization-leadership.mjs';
import { sectLogoByName } from '../../宗门系统/sect-logos.mjs';

interface SectApi {
  version: string;
  buildings: Record<string, BuildingConfig>;
  getBuildingCatalog(data: StatData): Record<string, BuildingConfig>;
  isImportantRole(type: string, role: string, organizationName?: string): boolean;
  formatSpiritStones(value: number): string;
  fameTier(value: number): string;
  relationTier(value: number): string;
  constructionCost(baseCost: number, targetLevel: number): number;
  constructionFundBalance(data: StatData): number;
  monthlyIncome(data: StatData): number;
  monthlyRecruitmentPreview(data: StatData): {
    eligible: boolean;
    recruited: number;
    capacity: number;
    total: number;
    reason?: string;
  };
  validateConstruction(data: StatData, buildingId: string): {
    ok: boolean;
    message?: string;
    cost?: number;
    targetLevel?: number;
    resolved?: { displayName: string };
  };
  constructAt(options: { messageId: string; buildingId: string; worldTime?: string }): Promise<{
    ok: boolean;
    message?: string;
    building?: string;
    targetLevel?: number;
    cost?: number;
  }>;
  updateCustomFeatureAt(options: { messageId: string; name: string; purpose: string }): Promise<{
    ok: boolean;
    message?: string;
    feature?: { name: string; purpose: string };
  }>;
  updateCustomFoundationAt(options: { messageId: string; foundation: { 理念: string; 所在地域: string; 主要驻地: string; 灵脉品级: string } }): Promise<{
    ok: boolean;
    message?: string;
    foundation?: { 理念: string; 所在地域: string; 主要驻地: string; 灵脉品级: string };
  }>;
  getSystemRole(data: StatData): string;
  getRoleDisplayTitle(data: StatData): string;
  inferSelfBuiltLeaderTitle(organizationName: string): string;
  updateCustomLeaderTitleAt(options: { messageId: string; title: string }): Promise<{
    ok: boolean;
    message?: string;
    title?: string;
  }>;
  contributeAt(options: { messageId: string; amount: number; grade: SpiritStoneGrade }): Promise<{
    ok: boolean;
    message?: string;
    amount?: number;
    grade?: SpiritStoneGrade;
    lowGradeAmount?: number;
    fundBalance?: number;
  }>;
  settleIncomeAt(options: { messageId: string; worldTime?: string }): Promise<{
    ok: boolean;
    message?: string;
    amount?: number;
    months?: number;
    fundBalance?: number;
    recruited?: number;
    changed?: boolean;
  }>;
}

type SpiritStoneGrade = '极品灵石' | '上品灵石' | '中品灵石' | '下品灵石';

interface BuildingConfig {
  area: string;
  baseCost: number;
  prerequisites: Array<[string, number]>;
  permissions?: string[];
  baselineLevel?: number;
  buildable?: boolean;
  monthlyIncome?: number;
  description?: string;
  levelFacts?: string[];
}

interface BuildingCard {
  id: string;
  displayName: string;
  area: string;
  level: number;
  state: string;
  nextCost: number | null;
  canBuild: boolean;
  reason: string;
  actionLabel: string;
  icon: string;
  description: string;
  currentFact: string;
  nextFact: string;
}

// 状态栏必须能独立展示宗门设施。核心脚本未加载时使用这份只读镜像；
// 实际建设、价格结算和权限判定仍只能调用 __DAOYUAN_SECT__。
const READ_ONLY_SECT_BUILDINGS: Record<string, BuildingConfig> = {
  山门: { area: '外围防线', baseCost: 1000, prerequisites: [], permissions: ['防务', '阵道'], description: '宗门入口、巡守、预警阵纹、外围护罩与护宗阵法的统一防线。', levelFacts: ['具备基础门禁、值守与预警阵纹', '形成常驻巡守和外围护罩', '可核验来客、封锁外围并抵挡低阶侵袭', '护宗阵法覆盖主要驻地，可应对大型攻势', '山域门禁、巡守与护宗大阵形成完整防御体系'] },
  宗门主殿: { area: '核心区域', baseCost: 5000, prerequisites: [], permissions: ['最高'], description: '宗门议事、典礼、任命与统筹核心。', levelFacts: ['可处理日常宗务', '可主持正式议事与任命', '可统筹多堂口和中型典礼', '可召开全宗议会与大型典礼', '可主持影响宗门根基的最高决策'] },
  弟子驻地: { area: '内外门区域', baseCost: 5000, prerequisites: [['宗门主殿', 1]], permissions: ['外门', '内门'], description: '外门居所、内门洞府与聚灵静室的统一体系；正常运转时按世界时间每月自动招收外门弟子。', levelFacts: ['具备基础弟子居所', '外门生活与修炼区域完善', '内门洞府和聚灵静室开放', '真传修行区与大型洞府群完备', '可承载顶尖宗门规模的分层驻地'] },
  任务堂: { area: '外门区域', baseCost: 3000, prerequisites: [['宗门主殿', 1]], permissions: ['外门'], description: '发布、领取、核验和结算组织任务。', levelFacts: ['可发布黄阶日常任务', '开放玄阶任务与跨地委托', '开放地阶任务与跨城行动', '可组织天阶任务和跨域行动', '可统筹影响玄天界的大型组织行动'] },
  传承体系: { area: '核心区域', baseCost: 10000, prerequisites: [['宗门主殿', 1]], permissions: ['传功', '藏经', '外门', '内门', '防务'], description: '传功、藏经、讲法、训练比试、战阵操演与宗门大比的统一体系。', levelFacts: ['开放基础功法、普通传功与基础训练', '开放内门传承、专门授课与小队合练', '开放高阶藏经、内门试炼与战阵操演', '拥有天阶传承、长老讲法和大型宗门大比', '可接触核心真传、祖师遗刻，并主持全宗最高规格演武'] },
  百艺诸堂: { area: '内门区域', baseCost: 10000, prerequisites: [['宗门主殿', 1]], permissions: ['丹道', '器道', '阵道', '符道'], monthlyIncome: 600, description: '丹、器、阵、符等技艺堂口的统一体系。', levelFacts: ['可完成基础炼制与修补', '可稳定处理玄阶委托', '可炼制地阶丹器符阵', '可承接天阶以下高阶委托', '具备镇宗级炼制与大型阵法能力'] },
  宗门产业: { area: '产业区域', baseCost: 8000, prerequisites: [['山门', 1]], permissions: ['灵植', '矿务', '灵兽'], monthlyIncome: 1000, description: '灵田、矿脉、药园和灵兽资源的生产体系。', levelFacts: ['形成基础资源产出', '拥有稳定灵田与采集地', '形成多类产业和专职管事', '拥有大型矿脉、药园或灵兽基地', '形成跨域资源网络与顶级产业'] },
  特色建筑: { area: '特色建筑', baseCost: 30000, prerequisites: [['宗门主殿', 2]], permissions: ['最高'], description: '由当前宗门世界书设定决定的唯一设施。', levelFacts: ['特色功能初步启用', '特色设施稳定运转', '开放核心区域与专属内容', '可承载高阶传承或大型事件', '完整发挥世界书规定的宗门独有能力'] },
};

const READ_ONLY_SECT_BASELINES: Record<string, Record<string, number>> = {
  顶尖: { 山门: 4, 宗门主殿: 5, 弟子驻地: 4, 任务堂: 4, 传承体系: 4, 百艺诸堂: 3, 宗门产业: 3, 特色建筑: 5 },
  大型: { 山门: 3, 宗门主殿: 4, 弟子驻地: 3, 任务堂: 3, 传承体系: 3, 百艺诸堂: 2, 宗门产业: 2, 特色建筑: 4 },
};

const props = defineProps<{ data: StatData }>();
const emit = defineEmits<{ refresh: [] }>();

const subTabs = computed(() => [
  { key: 'overview', label: '总览', icon: 'scroll', count: null },
  { key: 'domain', label: organizationType.value === '宗门' ? '宗域' : '架构', icon: 'mountain', count: architectureNodeCount.value },
  ...(Object.keys(buildingCatalog.value).length
    ? [{ key: 'build', label: facilityTabLabel.value, icon: 'fortress', count: Object.keys(buildingCatalog.value).length }]
    : []),
  { key: 'relations', label: '关系', icon: 'wind', count: relationRows.value.length },
]);

const activeTab = ref(sessionStorage.getItem('daoyuan_sect_active_tab') || 'overview');
const selectedZone = ref(sessionStorage.getItem('daoyuan_sect_selected_zone') || '核心区域');
const logoFailed = ref(false);
const sectIllustrationFailed = ref(false);
const sectIllustrationVersion = ref(0);
const illustrationRatio = ref('16 / 9');
const editingSectIllustration = ref(false);
const confirmingBuild = ref<BuildingCard | null>(null);
const confirmDialog = ref<HTMLElement | null>(null);
const confirmButton = ref<HTMLButtonElement | null>(null);
const editingFeature = ref(false);
const featureDialog = ref<HTMLElement | null>(null);
const featureSaveButton = ref<HTMLButtonElement | null>(null);
const featureDraftName = ref('');
const featureDraftPurpose = ref('');
const featureBusy = ref(false);
const editingFoundation = ref(false);
const foundationDialog = ref<HTMLElement | null>(null);
const foundationSaveButton = ref<HTMLButtonElement | null>(null);
const foundationDraft = ref({ 理念: '', 所在地域: '', 主要驻地: '', 灵脉品级: '' });
const foundationBusy = ref(false);
const editingLeaderTitle = ref(false);
const leaderTitleDialog = ref<HTMLElement | null>(null);
const leaderTitleSaveButton = ref<HTMLButtonElement | null>(null);
const leaderTitleDraft = ref('');
const leaderTitleBusy = ref(false);
const buildBusy = ref(false);
const fundBusy = ref(false);
const contributionAmount = ref('');
const spiritStoneGrades: SpiritStoneGrade[] = ['下品灵石', '中品灵石', '上品灵石', '极品灵石'];
const contributionGrade = ref<SpiritStoneGrade>('下品灵石');
const notice = ref<{ kind: 'success' | 'error'; text: string } | null>(null);
let buildOpener: HTMLElement | null = null;
let featureOpener: HTMLElement | null = null;
let foundationOpener: HTMLElement | null = null;
let leaderTitleOpener: HTMLElement | null = null;

watch(activeTab, value => sessionStorage.setItem('daoyuan_sect_active_tab', value));
watch(selectedZone, value => sessionStorage.setItem('daoyuan_sect_selected_zone', value));

const sect = computed(() => props.data.宗门);
const sectName = computed(() => {
  const name = String(props.data.主角.宗门 || '').trim();
  return /^(|无|散修|暂无宗门|暂无势力)$/.test(name) ? '尚未加入' : name;
});
const staticSect = computed(() => fixedOrganizationByName.get(sectName.value));
const configuredSectIllustration = computed<unknown>(() =>
  (sect.value as any)?.立绘 ?? (staticSect.value as any)?.illustration ?? '',
);
const customSectIllustrations = computed(() => {
  sectIllustrationVersion.value;
  return getCustomSectPortraits(sectName.value);
});
const hasCustomSectIllustration = computed(() => customSectIllustrations.value.length > 0);
const sectIllustrations = computed(() => {
  sectIllustrationVersion.value;
  return getSectPortraits(sectName.value, configuredSectIllustration.value);
});
const selectedSectIllustrationIndex = computed(() => {
  sectIllustrationVersion.value;
  return getSectPortraitIndex(sectName.value, sectIllustrations.value.length);
});
const sectIllustrationUrl = computed(() => {
  sectIllustrationVersion.value;
  return getSectPortraitUrl(sectName.value, configuredSectIllustration.value);
});
const organizationType = computed(() =>
  sect.value?.类型 && sect.value.类型 !== '无'
    ? sect.value.类型
    : staticSect.value?.organizationType || (sect.value?.来源 === '自建' ? '宗门' : '无'),
);
const architectureMode = computed(() => {
  if (organizationType.value === '宗门' || organizationType.value === '无') return 'sect';
  return staticSect.value?.architecture?.mode || ({
    仙朝: 'imperial',
    商会: 'mercantile',
    地下组织: 'network',
    妖族势力: 'clan',
  } as Record<string, string>)[organizationType.value] || 'clan';
});

const sectApi = computed<SectApi | null>(() => {
  try {
    const own = (window as any).__DAOYUAN_SECT__;
    const host = window.parent && window.parent !== window ? (window.parent as any).__DAOYUAN_SECT__ : null;
    return (host || own || null) as SectApi | null;
  } catch {
    return ((window as any).__DAOYUAN_SECT__ || null) as SectApi | null;
  }
});
const fallbackFacilityCatalog = computed<Record<string, BuildingConfig>>(() =>
  Object.fromEntries((staticSect.value?.facilities || []).map(([name, type]) => [
    name,
    { area: type, baseCost: 0, prerequisites: [], baselineLevel: 1, buildable: false },
  ])),
);
const readonlySectCatalog = computed<Record<string, BuildingConfig>>(() => {
  const baseline = sect.value?.来源 === '自建'
    ? {}
    : (READ_ONLY_SECT_BASELINES[String(staticSect.value?.scale || '')] || {});
  return Object.fromEntries(Object.entries(READ_ONLY_SECT_BUILDINGS).map(([name, config]) => [
    name,
    { ...config, baselineLevel: baseline[name] || 0 },
  ]));
});
const buildingCatalog = computed<Record<string, BuildingConfig>>(() => {
  const runtimeCatalog = sectApi.value?.getBuildingCatalog?.(props.data);
  if (runtimeCatalog && Object.keys(runtimeCatalog).length) return runtimeCatalog;
  return organizationType.value === '宗门' ? readonlySectCatalog.value : fallbackFacilityCatalog.value;
});
const facilityTabLabel = computed(() => {
  if (organizationType.value === '宗门') return '建设';
  if (organizationType.value === '地下组织') return '据点';
  return '设施';
});
const facilityActionNoun = computed(() => organizationType.value === '地下组织' ? '扩建' : '建设');

const fame = computed(() => clampNumber(sect.value?.天下声望, 0, 100));
const constructionFund = computed(() =>
  sectApi.value?.constructionFundBalance?.(props.data) ?? Math.max(0, Math.floor(Number(sect.value?.建设资金) || 0)),
);
const monthlyIncome = computed(() => sectApi.value?.monthlyIncome?.(props.data) ?? 0);
const DORMITORY_CAPACITY = [0, 10_000, 50_000, 500_000, 10_000_000, 80_000_000];
const dormitoryLevel = computed(() => clampNumber(sect.value?.建筑?.弟子驻地?.等级, 0, 5));
const isSelfBuiltSect = computed(() => sect.value?.来源 === '自建' && organizationType.value === '宗门');
const hasMonthlySettlement = computed(() => monthlyIncome.value > 0 || (isSelfBuiltSect.value && dormitoryLevel.value > 0));
const recruitmentPreview = computed(() => sectApi.value?.monthlyRecruitmentPreview?.(props.data));
const selectedStoneBalance = computed(() =>
  Math.max(0, Math.floor(Number(props.data.主角[contributionGrade.value]) || 0)),
);
const personalStoneSummary = computed(() => {
  const values = spiritStoneGrades
    .slice()
    .reverse()
    .map(grade => ({ grade, amount: Math.max(0, Math.floor(Number(props.data.主角[grade]) || 0)) }))
    .filter(item => item.amount > 0);
  if (!values.length) return '0';
  return values.slice(0, 2).map(item => `${formatNumber(item.amount)}${item.grade.slice(0, 2)}`).join(' · ');
});
const validContributionAmount = computed(() => {
  const amount = Math.floor(Number(contributionAmount.value));
  return Number.isFinite(amount) && amount > 0 && amount <= selectedStoneBalance.value;
});
const personalFame = computed(() => clampNumber(sect.value?.个人声望, 0, 100));
const fameLabel = computed(() => sectApi.value?.fameTier(fame.value) ?? fallbackFameTier(fame.value));
const personalFameLabel = computed(() => {
  if (personalFame.value >= 80) return '宗门敬仰';
  if (personalFame.value >= 60) return '举足轻重';
  if (personalFame.value >= 40) return '颇受认可';
  if (personalFame.value >= 20) return '初获认可';
  return '声名未显';
});
const sourceLabel = computed(() => ({
  世界书: `玄天界既有${organizationType.value}`,
  自建: '玩家自建组织',
  无: '散修',
}[sect.value?.来源 || '无'] || '组织状态'));
const systemRole = computed(() => sectApi.value?.getSystemRole?.(props.data) || String(sect.value?.职位 || '无'));
const defaultLeaderTitle = computed(() => sectApi.value?.inferSelfBuiltLeaderTitle?.(sectName.value) || '首领');
const displayRole = computed(() => sectApi.value?.getRoleDisplayTitle?.(props.data) || String(sect.value?.显示职位 || sect.value?.职位 || '无'));
const canEditLeaderTitle = computed(() => isSelfBuiltSect.value && systemRole.value === '宗主' && typeof sectApi.value?.updateCustomLeaderTitleAt === 'function');
const sealText = computed(() => sectName.value === '尚未加入' ? '散' : sectName.value.slice(0, 1));
const logoUrl = computed(() => {
  const configured = sectLogoByName.get(sectName.value)?.logoUrl || '';
  const preview = import.meta.env.DEV
    ? String((window as any).__DAOYUAN_SECT_LOGOS__?.[sectName.value] || '')
    : '';
  return configured || preview;
});
watch(sectName, () => { logoFailed.value = false; });
const overview = computed(() => {
  const custom = sect.value?.自建档案;
  if (sect.value?.来源 === '自建' && custom) {
    return {
      理念: custom.理念 || '尚未确立组织理念',
      所在地域: custom.所在地域 || '未载明',
      主要驻地: custom.主要驻地 || '未载明',
      灵脉品级: custom.灵脉品级 || '',
    };
  }
  return {
    理念: staticSect.value?.ideology || '未从世界书识别到当前组织资料',
    所在地域: staticSect.value?.region || '未载明',
    主要驻地: staticSect.value?.mainBase || '未载明',
    灵脉品级: '',
  };
});

const scaleLabel = computed(() => staticSect.value?.scale || inferScale(sect.value?.自建档案?.总人数 || 0));
const populationLabel = computed(() => {
  const total = staticSect.value?.totalPopulation ?? sect.value?.自建档案?.总人数 ?? 0;
  return total > 0 ? `约${formatCompactNumber(total)}人` : '人数未载明';
});
const heroSubtitle = computed(() => `${overview.value.所在地域} · ${overview.value.主要驻地}`);
const feature = computed(() => {
  if (sect.value?.来源 === '自建') {
    return {
      name: sect.value.自建档案?.特色建筑 || '尚未确立',
      type: '自建组织特色建筑',
      purpose: sect.value.自建档案?.特色能力 || '尚未录入特色能力。',
    };
  }
  return staticSect.value?.special || { name: '未载明', type: '世界书未载明', purpose: '当前组织没有可读取的特色建筑资料。' };
});
const canEditFeature = computed(() => sect.value?.来源 === '自建' && typeof sectApi.value?.updateCustomFeatureAt === 'function');
const canEditFoundation = computed(() => sect.value?.来源 === '自建' && typeof sectApi.value?.updateCustomFoundationAt === 'function');

const personnelRows = computed(() => {
  const rows: Array<{ kind: 'head' | 'player' | 'core'; name: string; role: string; status: string }> = [];
  const dynamic = sect.value?.人员架构;
  const fallback = fixedLeadershipByName.get(sectName.value);
  const dynamicInitialized = Boolean(
    String(dynamic?.最高负责人?.姓名 || '').trim() ||
    String(dynamic?.最高负责人?.职位 || '').trim(),
  );
  const baselineMarker = `organization:baseline:v1:${sectName.value}`;
  const dynamicAuthoritative = (sect.value?._结算记录 || []).some(record => String(record) === baselineMarker);
  const dynamicLeaderMatchesBaseline = Boolean(
    fallback && String(dynamic?.最高负责人?.职位 || '').trim() === fallback.role,
  );
  const useDynamicLeader = dynamicInitialized && (
    !fallback || dynamicAuthoritative || dynamicLeaderMatchesBaseline
  );
  const headName = String(
    useDynamicLeader ? (dynamic?.最高负责人?.姓名 || '未载明') : (fallback?.name || ''),
  ).trim();
  const headRole = String(
    useDynamicLeader ? (dynamic?.最高负责人?.职位 || '最高负责人') : (fallback?.role || ''),
  ).trim();
  const headStatus = String(
    useDynamicLeader ? (dynamic?.最高负责人?.状态 || '在任') : (fallback ? '世界书初始' : ''),
  ).trim();
  if (headName && headName !== '无') {
    rows.push({
      kind: 'head',
      name: headName,
      role: headRole || '最高负责人',
      status: headStatus || '在任',
    });
  }

  const protagonistName = String(props.data.主角.姓名 || '主角').trim();
  const protagonistRole = systemRole.value;
  const protagonistDisplayRole = displayRole.value;
  const importantPlayerRole = sectApi.value?.isImportantRole?.(
    organizationType.value,
    protagonistRole,
    sectName.value,
  ) ?? /宗主|掌教|方丈|宫主|魂主|长老|峰主|堂主|阁主|首座|圣子|圣女|神女|佛子|佛女|大帝|摄政王|三公|九卿|司主|监正|大将军|统领|州牧|郡守|楼主|黑金之主|黑金第|面首领|族长|绛鳞王|皇女|王女|少主|猿帅|蛟帅|战将|祭司/.test(protagonistRole);
  if (
    importantPlayerRole &&
    protagonistRole &&
    protagonistRole !== '无' &&
    !rows.some(row => row.name === protagonistName && row.role === protagonistDisplayRole)
  ) {
    rows.push({
      kind: 'player',
      name: protagonistName,
      role: protagonistDisplayRole,
      status: '玩家',
    });
  }

  const dynamicMembers = Object.entries(dynamic?.核心成员 || {}).map(([name, record]) => ({ name, ...record }));
  const fallbackMembers = (fallback?.members || []).map(member => ({ ...member, 状态: '世界书初始', 职位: member.role }));
  const members = dynamicAuthoritative
    ? dynamicMembers
    : [...fallbackMembers.filter(item => !dynamicMembers.some(dynamicMember => dynamicMember.name === item.name)), ...dynamicMembers];
  for (const member of members.slice(0, 24)) {
    const name = 'name' in member ? member.name : '';
    const record = '职位' in member ? member : { 职位: '', 状态: '' };
    const cleanName = String(name || '').trim();
    const role = String(record?.职位 || '').trim();
    if (!cleanName || cleanName === '无' || !role) continue;
    if (rows.some(row => row.name === cleanName && row.role === role)) continue;
    rows.push({
      kind: 'core',
      name: cleanName,
      role,
      status: String(record?.状态 || '在任'),
    });
  }
  return rows;
});

const domainZones = computed(() => {
  const isSect = organizationType.value === '宗门' || organizationType.value === '无';
  const defs = [
    ['外围防线', '外防', 'mountain'],
    ['外门区域', isSect ? '外门' : '外围', 'door'],
    ['内门区域', isSect ? '内门' : '内部', 'scroll'],
    ['核心区域', '核心', 'fortress'],
    ['产业区域', '产业', 'gem'],
    ['禁地区域', '禁地', 'warning'],
    ['特色建筑', '特色', 'spark'],
  ] as const;
  return defs.map(([key, short, icon]) => ({ key, short, icon }));
});

const organizationNodes = computed<Array<{ key: string; label: string; detail: string }>>(() => {
  const configured = staticSect.value?.architecture?.nodes;
  if (configured?.length) return configured;
  if (organizationType.value === '妖族势力') {
    return [
      { key: '族群核心', label: '王庭', detail: staticSect.value?.locations?.核心区域 || overview.value.主要驻地 },
      { key: '外围领地', label: '族域', detail: staticSect.value?.locations?.外围防线 || '外围领地未载明' },
      { key: '基层族众', label: '族众', detail: staticSect.value?.locations?.外门区域 || '基层族众分布未载明' },
      { key: '高阶族众', label: '高阶', detail: staticSect.value?.locations?.内门区域 || '高阶族众分布未载明' },
      { key: '族群战力', label: '战团', detail: staticSect.value?.special?.purpose || '族群战力体系未载明' },
      { key: '资源领地', label: '资源', detail: staticSect.value?.locations?.产业区域 || '资源领地未载明' },
      { key: '族群禁地', label: '禁地', detail: staticSect.value?.locations?.禁地区域 || '族群禁地未载明' },
    ];
  }
  return [];
});
const architectureNodeCount = computed(() =>
  architectureMode.value === 'sect' ? domainZones.value.length : organizationNodes.value.length,
);
const architectureTitle = computed(() =>
  staticSect.value?.architecture?.title || (organizationType.value === '妖族势力' ? '族群与领地架构' : '组织架构'),
);
const architectureDescription = computed(() =>
  staticSect.value?.architecture?.description || `${sectName.value}以族群核心统领族众、战团与领地资源。`,
);
const architectureEyebrow = computed(() => ({
  imperial: '皇权中枢',
  mercantile: '商路层级',
  network: '隐秘网络',
  clan: '族群统属',
}[architectureMode.value] || '组织架构'));

function facilityFact(buildingId: string, level: number, fact: string): string {
  if (buildingId !== '弟子驻地' || level <= 0) return fact;
  const preview = recruitmentPreview.value;
  if (level === dormitoryLevel.value && preview?.eligible) {
    return `${fact}；月度招募：按当前建筑与天下声望，预计招收${formatNumber(preview.recruited)}名外门弟子；当前${formatNumber(preview.total)}/${formatNumber(preview.capacity)}人`;
  }
  return `${fact}；人口承载上限提升至${formatNumber(DORMITORY_CAPACITY[level] || 0)}人，月度招募量将随全宗建筑与天下声望动态变化`;
}

const buildingsByArea = computed(() => {
  const result: Record<string, Array<{ name: string; level: number; state: string }>> = {};
  const seen = new Set<string>();
  for (const [id, config] of Object.entries(buildingCatalog.value)) {
    const name = id === '特色建筑' ? feature.value.name : id;
    const record = sect.value?.建筑?.[name];
    const level = clampNumber(record?.等级 ?? config.baselineLevel ?? 0, 0, 5);
    if (level <= 0) continue;
    seen.add(name);
    const area = config.area || (name === feature.value.name ? '特色建筑' : '未分类');
    (result[area] ||= []).push({
      name,
      level,
      state: String(record?.状态 || '正常'),
    });
  }
  for (const [name, record] of Object.entries(sect.value?.建筑 ?? {})) {
    if (seen.has(name)) continue;
    const id = resolveBuildingId(name);
    const area = buildingCatalog.value[id]?.area || (name === feature.value.name ? '特色建筑' : '未分类');
    (result[area] ||= []).push({
      name,
      level: clampNumber((record as 宗门建筑).等级, 1, 5),
      state: String((record as 宗门建筑).状态 || '正常'),
    });
  }
  return result;
});

const selectedZoneInfo = computed(() => {
  const key = selectedZone.value;
  if (key === '特色建筑') {
    return {
      label: '特色建筑',
      description: `${feature.value.name}：${feature.value.purpose}`,
      buildings: buildingsByArea.value[key] || [],
    };
  }
  const description = staticSect.value?.locations?.[key] ||
    (key === '核心区域' ? overview.value.主要驻地 : `自建组织${key}，具体布局随建设记录逐步形成。`);
  return {
    label: key,
    description,
    buildings: buildingsByArea.value[key] || [],
  };
});

const selectedArchitectureInfo = computed(() => {
  if (architectureMode.value === 'sect') return selectedZoneInfo.value;
  const node = organizationNodes.value.find(item => item.key === selectedZone.value) || organizationNodes.value[0];
  return {
    label: node?.key || '组织架构',
    description: node?.detail || '世界书未载明当前组织架构。',
    buildings: [],
  };
});

const buildingCards = computed<BuildingCard[]>(() => {
  const api = sectApi.value;
  if (!api) {
    return Object.entries(buildingCatalog.value).map(([name, config]) => {
      const displayName = name === '特色建筑' ? feature.value.name : name;
      const record = sect.value?.建筑?.[displayName];
      const level = clampNumber(record?.等级 ?? config.baselineLevel ?? 0, 0, 5);
      return {
        id: name,
        displayName,
        area: config.area,
        level,
        state: record?.状态 || ((config.baselineLevel || 0) > 0 ? '正常' : '未建设'),
        nextCost: null,
        canBuild: false,
        reason: '组织核心脚本未加载',
        actionLabel: '暂不可操作',
        icon: buildingIcon(config.area),
        description: config.description || '该设施的具体功能由组织设定决定。',
        currentFact: facilityFact(name, level, config.levelFacts?.[Math.max(0, level - 1)] || (level > 0 ? '设施已投入使用' : '尚未形成可用能力')),
        nextFact: level < 5 ? facilityFact(name, level + 1, config.levelFacts?.[level] || '') : '',
      };
    });
  }
  return Object.entries(buildingCatalog.value).map(([id, config]) => {
    const displayName = id === '特色建筑' ? (sect.value?.自建档案?.特色建筑 || feature.value.name) : id;
    const current = sect.value?.建筑?.[displayName];
    const level = clampNumber(current?.等级 ?? config.baselineLevel ?? 0, 0, 5);
    const state = current?.状态 || (level > 0 ? '正常' : '未建设');
    const check = api.validateConstruction(props.data, id);
    const nextCost = config.buildable !== false && level < 5 ? api.constructionCost(config.baseCost, level + 1) : null;
    const actionLabel = config.buildable === false
      ? '世界书既有'
      : level > 0
        ? (level >= 5 ? '已臻圆满' : (organizationType.value === '地下组织' ? '扩建据点' : `升级${facilityTabLabel.value}`))
        : (organizationType.value === '地下组织' ? '建立据点' : `开始${facilityActionNoun.value}`);
    return {
      id,
      displayName,
      area: config.area,
      level,
      state,
      nextCost,
      canBuild: check.ok,
      reason: check.ok ? '满足建设条件' : (check.message || '当前不可建设'),
      actionLabel,
      icon: buildingIcon(config.area),
      description: config.description || '该设施的具体功能由组织设定决定。',
      currentFact: facilityFact(id, level, config.levelFacts?.[Math.max(0, level - 1)] || (level > 0 ? '设施已投入使用' : '尚未形成可用能力')),
      nextFact: level < 5 ? facilityFact(id, level + 1, config.levelFacts?.[level] || '') : '',
    };
  });
});

const relationRows = computed(() => {
  const rows = new Map<string, {
    key: string;
    target: string;
    tier: string;
    value: number | null;
    reason: string;
    source: string;
    tone: string;
    axisPosition: string;
  }>();
  for (const relation of staticSect.value?.relations ?? []) {
    const [target, state, evidence] = relation;
    rows.set(target, {
      key: `baseline:${target}`,
      target,
      tier: state,
      value: null,
      reason: evidence,
      source: '世界书基线',
      tone: relationTone(state),
      axisPosition: baselinePosition(state),
    });
  }
  for (const [pair, record] of Object.entries(props.data.宗门关系 ?? {})) {
    const names = pair.split('↔').map(name => name.trim()).filter(Boolean);
    const target = names.includes(sectName.value) ? names.find(name => name !== sectName.value)! : pair;
    const value = clampNumber(record.数值, -100, 100);
    const tier = sectApi.value?.relationTier(value) || '动态';
    rows.set(target, {
      key: `dynamic:${pair}`,
      target,
      tier,
      value,
      reason: record.原因 || '最近一次动态变化未记录原因',
      source: '动态关系',
      tone: relationTone(tier),
      axisPosition: `${(value + 100) / 2}%`,
    });
  }
  return [...rows.values()];
});

function resolveBuildingId(displayName: string): string {
  if (buildingCatalog.value[displayName]) return displayName;
  if (displayName === feature.value.name) return '特色建筑';
  return displayName;
}

function buildingIcon(area: string): string {
  const exact = ({
    外围防线: 'mountain',
    外门区域: 'door',
    内门区域: 'scroll',
    核心区域: 'fortress',
    产业区域: 'gem',
    特色建筑: 'spark',
  } as Record<string, string>)[area];
  if (exact) return exact;
  if (/防|要塞|城防/.test(area)) return 'mountain';
  if (/资源|商|分楼/.test(area)) return 'gem';
  if (/情报|观星|钦天|禁制/.test(area)) return 'spark';
  if (/暗杀|镇魔|隐秘/.test(area)) return 'warning';
  return 'fortress';
}

function nodePosition(index: number) {
  const positions = [
    ['50%', '12%'], ['82%', '31%'], ['82%', '69%'], ['50%', '88%'],
    ['18%', '69%'], ['18%', '31%'], ['50%', '50%'],
  ];
  return { left: positions[index][0], top: positions[index][1] };
}

function onSectIllustrationLoad(event: Event) {
  const image = event.currentTarget as HTMLImageElement;
  if (!image.naturalWidth || !image.naturalHeight) return;
  const ratio = Math.min(2.5, Math.max(0.6, image.naturalWidth / image.naturalHeight));
  illustrationRatio.value = String(ratio);
  sectIllustrationFailed.value = false;
}

function onSectIllustrationChanged() {
  illustrationRatio.value = '16 / 9';
  sectIllustrationFailed.value = false;
  sectIllustrationVersion.value++;
}

function selectSectIllustration(index: number) {
  setSectPortraitIndex(sectName.value, index);
  illustrationRatio.value = '16 / 9';
  sectIllustrationFailed.value = false;
  sectIllustrationVersion.value++;
}

function organizationNodePosition(index: number) {
  const positionsByMode: Record<string, Array<[string, string]>> = {
    mercantile: [
      ['50%', '31%'], ['50%', '47%'], ['18%', '68%'],
      ['50%', '68%'], ['82%', '68%'], ['50%', '88%'],
    ],
    imperial: [
      ['50%', '52%'], ['20%', '33%'], ['50%', '28%'], ['80%', '33%'],
      ['22%', '73%'], ['50%', '78%'], ['78%', '73%'],
    ],
    network: [
      ['50%', '52%'], ['18%', '34%'], ['50%', '27%'], ['82%', '34%'],
      ['76%', '73%'], ['24%', '73%'], ['50%', '86%'],
    ],
    clan: [
      ['50%', '52%'], ['18%', '34%'], ['50%', '27%'], ['82%', '34%'],
      ['78%', '72%'], ['50%', '80%'], ['22%', '72%'],
    ],
  };
  const positions = positionsByMode[architectureMode.value] || positionsByMode.clan;
  const position = positions[index] || ['50%', '50%'];
  return { left: position[0], top: position[1] };
}

function nodeCaption(index: number): string {
  if (index === 0) return '核心';
  return ({
    imperial: '辖属',
    mercantile: '层级',
    network: '节点',
    clan: '族属',
  } as Record<string, string>)[architectureMode.value] || '节点';
}

function openBuildConfirm(building: BuildingCard) {
  if (!building.canBuild) return;
  buildOpener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  confirmingBuild.value = building;
  nextTick(() => confirmButton.value?.focus());
}

function closeBuildConfirm() {
  if (buildBusy.value) return;
  confirmingBuild.value = null;
  nextTick(() => {
    buildOpener?.focus();
    buildOpener = null;
  });
}

function openFeatureEditor() {
  if (!canEditFeature.value) return;
  featureOpener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  featureDraftName.value = feature.value.name === '尚未确立' ? '' : feature.value.name;
  featureDraftPurpose.value = feature.value.purpose === '尚未录入特色能力。' ? '' : feature.value.purpose;
  editingFeature.value = true;
  nextTick(() => featureSaveButton.value?.focus());
}

function closeFeatureEditor() {
  if (featureBusy.value) return;
  editingFeature.value = false;
  nextTick(() => {
    featureOpener?.focus();
    featureOpener = null;
  });
}

function onFeatureDialogKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault();
    closeFeatureEditor();
    return;
  }
  if (event.key !== 'Tab' || !featureDialog.value) return;
  const focusable = [...featureDialog.value.querySelectorAll<HTMLElement>(
    'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
  )];
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

async function saveFeatureEditor() {
  const api = sectApi.value;
  if (!api || !canEditFeature.value || featureBusy.value) return;
  featureBusy.value = true;
  notice.value = null;
  try {
    const result = await api.updateCustomFeatureAt({
      messageId: String(requireLatestAssistantMessage()),
      name: featureDraftName.value,
      purpose: featureDraftPurpose.value,
    });
    if (!result.ok) throw new Error(result.message || '特色建筑保存失败');
    emit('refresh');
    notice.value = { kind: 'success', text: `已更新特色建筑「${result.feature?.name || featureDraftName.value.trim()}」` };
    editingFeature.value = false;
    nextTick(() => featureOpener?.focus());
  } catch (error) {
    notice.value = { kind: 'error', text: error instanceof Error ? error.message : '特色建筑保存失败' };
  } finally {
    featureBusy.value = false;
  }
}

function openFoundationEditor() {
  if (!canEditFoundation.value) return;
  foundationOpener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  foundationDraft.value = {
    理念: overview.value.理念 === '尚未确立组织理念' ? '' : overview.value.理念,
    所在地域: overview.value.所在地域 === '未载明' ? '' : overview.value.所在地域,
    主要驻地: overview.value.主要驻地 === '未载明' ? '' : overview.value.主要驻地,
    灵脉品级: overview.value.灵脉品级,
  };
  editingFoundation.value = true;
  nextTick(() => foundationSaveButton.value?.focus());
}

function closeFoundationEditor() {
  if (foundationBusy.value) return;
  editingFoundation.value = false;
  nextTick(() => {
    foundationOpener?.focus();
    foundationOpener = null;
  });
}

function onFoundationDialogKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault();
    closeFoundationEditor();
    return;
  }
  if (event.key !== 'Tab' || !foundationDialog.value) return;
  const focusable = [...foundationDialog.value.querySelectorAll<HTMLElement>(
    'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
  )];
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

async function saveFoundationEditor() {
  const api = sectApi.value;
  if (!api || !canEditFoundation.value || foundationBusy.value) return;
  foundationBusy.value = true;
  notice.value = null;
  try {
    const result = await api.updateCustomFoundationAt({
      messageId: String(requireLatestAssistantMessage()),
      foundation: foundationDraft.value,
    });
    if (!result.ok) throw new Error(result.message || '组织根基保存失败');
    emit('refresh');
    notice.value = { kind: 'success', text: '已更新组织根基资料' };
    editingFoundation.value = false;
    nextTick(() => foundationOpener?.focus());
  } catch (error) {
    notice.value = { kind: 'error', text: error instanceof Error ? error.message : '组织根基保存失败' };
  } finally {
    foundationBusy.value = false;
  }
}

function openLeaderTitleEditor() {
  if (!canEditLeaderTitle.value) return;
  leaderTitleOpener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  leaderTitleDraft.value = String(sect.value?.显示职位 || '').trim();
  editingLeaderTitle.value = true;
  nextTick(() => leaderTitleSaveButton.value?.focus());
}

function closeLeaderTitleEditor() {
  if (leaderTitleBusy.value) return;
  editingLeaderTitle.value = false;
  nextTick(() => {
    leaderTitleOpener?.focus();
    leaderTitleOpener = null;
  });
}

function onLeaderTitleDialogKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault();
    closeLeaderTitleEditor();
    return;
  }
  if (event.key !== 'Tab' || !leaderTitleDialog.value) return;
  const focusable = [...leaderTitleDialog.value.querySelectorAll<HTMLElement>(
    'button:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex="-1"])',
  )];
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

async function saveLeaderTitleEditor() {
  const api = sectApi.value;
  if (!api || !canEditLeaderTitle.value || leaderTitleBusy.value) return;
  leaderTitleBusy.value = true;
  notice.value = null;
  try {
    const result = await api.updateCustomLeaderTitleAt({
      messageId: String(requireLatestAssistantMessage()),
      title: leaderTitleDraft.value,
    });
    if (!result.ok) throw new Error(result.message || '组织称谓保存失败');
    emit('refresh');
    notice.value = { kind: 'success', text: `已将对外称谓设为「${result.title || defaultLeaderTitle.value}」` };
    editingLeaderTitle.value = false;
    nextTick(() => leaderTitleOpener?.focus());
  } catch (error) {
    notice.value = { kind: 'error', text: error instanceof Error ? error.message : '组织称谓保存失败' };
  } finally {
    leaderTitleBusy.value = false;
  }
}

function onDialogKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault();
    closeBuildConfirm();
    return;
  }
  if (event.key !== 'Tab' || !confirmDialog.value) return;
  const focusable = [...confirmDialog.value.querySelectorAll<HTMLElement>(
    'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
  )].filter(element => !element.hasAttribute('hidden'));
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

async function confirmBuild() {
  const building = confirmingBuild.value;
  const api = sectApi.value;
  if (!building || !api || buildBusy.value) return;
  buildBusy.value = true;
  notice.value = null;
  try {
    const currentId = Number(getCurrentMessageId());
    const latestId = getLastMessageId();
    const latestMessage = getChatMessages(latestId)[0];
    if (!Number.isFinite(currentId) || currentId !== latestId || latestMessage?.role !== 'assistant') {
      throw new Error('当前状态栏不是最新AI消息楼层，请在最新回复的宗门面板中操作。');
    }
    const result = await api.constructAt({
      messageId: String(currentId),
      buildingId: building.id,
      worldTime: props.data.世界?.当前时间,
    });
    if (!result.ok) throw new Error(result.message || '建设结算失败');
    confirmingBuild.value = null;
    emit('refresh');
    notice.value = {
      kind: 'success',
      text: `${result.building || building.displayName}已提升至Lv.${result.targetLevel ?? building.level + 1}`,
    };
  } catch (error) {
    notice.value = { kind: 'error', text: error instanceof Error ? error.message : '建设结算失败' };
  } finally {
    buildBusy.value = false;
  }
}

function requireLatestAssistantMessage(): number {
  const currentId = Number(getCurrentMessageId());
  const latestId = getLastMessageId();
  const latestMessage = getChatMessages(latestId)[0];
  if (!Number.isFinite(currentId) || currentId !== latestId || latestMessage?.role !== 'assistant') {
    throw new Error('当前状态栏不是最新AI消息楼层，请在最新回复的宗门面板中操作。');
  }
  return currentId;
}

async function contributeFunds() {
  const api = sectApi.value;
  const amount = Math.floor(Number(contributionAmount.value));
  if (!api || !validContributionAmount.value || fundBusy.value) return;
  fundBusy.value = true;
  notice.value = null;
  try {
    const currentId = requireLatestAssistantMessage();
    const result = await api.contributeAt({
      messageId: String(currentId),
      amount,
      grade: contributionGrade.value,
    });
    if (!result.ok) throw new Error(result.message || '个人注资失败');
    contributionAmount.value = '';
    emit('refresh');
    notice.value = {
      kind: 'success',
      text: `已注入${formatNumber(result.amount ?? amount)}${result.grade ?? contributionGrade.value}（折合${formatNumber(result.lowGradeAmount ?? amount)}下品灵石），建设资金现为${formatNumber(result.fundBalance ?? 0)}`,
    };
  } catch (error) {
    notice.value = { kind: 'error', text: error instanceof Error ? error.message : '个人注资失败' };
  } finally {
    fundBusy.value = false;
  }
}

async function settleMonthlyIncome() {
  const api = sectApi.value;
  if (!api || fundBusy.value) return;
  fundBusy.value = true;
  notice.value = null;
  try {
    const currentId = requireLatestAssistantMessage();
    const result = await api.settleIncomeAt({
      messageId: String(currentId),
      worldTime: props.data.世界?.当前时间,
    });
    if (!result.ok) throw new Error(result.message || '产业收益结算失败');
    emit('refresh');
    notice.value = {
      kind: 'success',
      text: result.message || `已结算${result.months ?? 1}个月月度事务`,
    };
  } catch (error) {
    notice.value = { kind: 'error', text: error instanceof Error ? error.message : '产业收益结算失败' };
  } finally {
    fundBusy.value = false;
  }
}

function formatNumber(value: unknown): string {
  const number = Math.max(0, Math.floor(Number(value) || 0));
  return number.toLocaleString('zh-CN');
}

function formatSignedNumber(value: unknown): string {
  const number = Math.floor(Number(value) || 0);
  return `${number > 0 ? '+' : ''}${number.toLocaleString('zh-CN')}`;
}

function formatCompactNumber(value: number): string {
  if (value >= 100_000_000) return `${(value / 100_000_000).toFixed(1).replace(/\.0$/, '')}亿`;
  if (value >= 10_000) return `${(value / 10_000).toFixed(0)}万`;
  return formatNumber(value);
}

function clampNumber(value: unknown, min: number, max: number): number {
  const number = Number(value);
  if (!Number.isFinite(number)) return min;
  return Math.min(max, Math.max(min, number));
}

function inferScale(population: number): string {
  if (!population) return '未定';
  if (population <= 10_000) return '小型';
  if (population <= 500_000) return '中型';
  if (population <= 10_000_000) return '大型';
  return '顶尖';
}

function fallbackFameTier(value: number): string {
  if (value >= 100) return '天下共尊';
  if (value >= 85) return '名动玄天';
  if (value >= 65) return '威名远扬';
  if (value >= 45) return '名震一域';
  if (value >= 25) return '声名鹊起';
  if (value >= 10) return '小有名气';
  return '默默无闻';
}

function relationTone(tier: string): string {
  if (['死敌', '敌对'].includes(tier)) return 'danger';
  if (tier === '紧张') return 'warn';
  if (['友善', '合作', '盟友'].includes(tier)) return 'positive';
  return 'neutral';
}

function baselinePosition(tier: string): string {
  return ({
    死敌: '4%', 敌对: '20%', 紧张: '38%', 中立: '50%',
    友善: '63%', 合作: '80%', 盟友: '96%',
  } as Record<string, string>)[tier] || '50%';
}

onMounted(() => {
  const validKeys = architectureMode.value === 'sect'
    ? domainZones.value.map(zone => zone.key)
    : organizationNodes.value.map(node => node.key);
  if (!validKeys.includes(selectedZone.value)) selectedZone.value = validKeys[0] || '核心区域';
  if (!subTabs.value.some(tab => tab.key === activeTab.value)) activeTab.value = 'domain';
});

watch([sectName, architectureMode], () => {
  const validKeys = architectureMode.value === 'sect'
    ? domainZones.value.map(zone => zone.key)
    : organizationNodes.value.map(node => node.key);
  if (!validKeys.includes(selectedZone.value)) selectedZone.value = validKeys[0] || '核心区域';
  if (!subTabs.value.some(tab => tab.key === activeTab.value)) activeTab.value = 'domain';
});
watch(sectIllustrationUrl, () => { sectIllustrationFailed.value = false; });
</script>

<style lang="scss" scoped>
.sect-shell {
  position: relative;
  min-width: 0;
  color: var(--c-text);
}

.sect-hero {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.85em;
  padding: 0.25em 0.1em 0.8em;
  border-bottom: 1px solid var(--c-border-gold);
}

.sect-seal {
  width: 3.2em;
  height: 3.2em;
  display: grid;
  place-items: center;
  color: #f0ddbd;
  background: linear-gradient(145deg, #11151d, #05070a);
  border: 1px solid var(--c-border-gold);
  box-shadow: inset 0 0 0 2px rgba(216, 193, 136, 0.06), 0 0 14px rgba(0, 0, 0, 0.38);
  font-size: 1.35em;
  font-weight: 700;
  border-radius: 3px;
  overflow: hidden;

  img {
    width: 82%;
    height: 82%;
    display: block;
    object-fit: contain;
  }
}

.sect-title {
  min-width: 0;

  h2 {
    margin: 0.08em 0;
    color: var(--c-primary);
    font-size: clamp(1.12em, 3vw, 1.45em);
    letter-spacing: 0.12em;
    overflow-wrap: anywhere;
  }

  p {
    margin: 0;
    color: var(--c-text-muted);
    font-size: 0.76em;
    overflow-wrap: anywhere;
  }
}

.sect-kicker {
  display: flex;
  align-items: center;
  gap: 0.5em;
  color: var(--c-text-dim);
  font-size: 0.7em;
  letter-spacing: 0.1em;
}

.rank-badge {
  padding: 0.08em 0.48em;
  color: var(--c-luck);
  border: 1px solid color-mix(in srgb, var(--c-luck) 40%, transparent);
  border-radius: 999px;
  letter-spacing: 0.04em;
}

.fame-orbit {
  --fame: 0%;
  position: relative;
  width: 4.8em;
  aspect-ratio: 1;
  display: grid;
  place-content: center;
  text-align: center;
  border-radius: 50%;
  background:
    radial-gradient(circle at center, var(--c-surface) 58%, transparent 60%),
    conic-gradient(var(--c-primary) var(--fame), var(--c-border) 0);
  box-shadow: inset 0 0 14px rgba(0, 0, 0, 0.42);

  strong {
    color: var(--c-primary);
    font-size: 1.02em;
    line-height: 1;
  }

  span {
    max-width: 5em;
    margin-top: 0.28em;
    color: var(--c-text-muted);
    font-size: 0.55em;
    line-height: 1.15;
  }
}

.sect-tabs {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.3em;
  margin: 0.65em 0;
  padding: 0.24em;
  background: rgba(0, 0, 0, 0.2);
  border: 1px solid var(--c-border);
  border-radius: 4px;

  button {
    min-width: 0;
    min-height: 2.65em;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.35em;
    padding: 0.38em 0.45em;
    color: var(--c-text-muted);
    background: transparent;
    border: 1px solid transparent;
    border-radius: 3px;
    font: inherit;
    font-size: 0.78em;
    cursor: pointer;
  }

  button:hover,
  button:focus-visible {
    color: var(--c-text);
    border-color: var(--c-border);
    outline: none;
  }

  button.active {
    color: var(--c-primary);
    background: linear-gradient(180deg, rgba(216, 193, 136, 0.12), rgba(216, 193, 136, 0.03));
    border-color: var(--c-border-gold);
    box-shadow: inset 0 -2px 0 var(--c-primary-dim);
  }
}

.mini-count {
  min-width: 1.4em;
  padding: 0 0.35em;
  color: var(--c-primary);
  background: rgba(216, 193, 136, 0.1);
  border-radius: 999px;
  font-size: 0.75em;
  font-variant-numeric: tabular-nums;
}

.sect-page {
  min-width: 0;
  animation: page-in 0.2s ease-out;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0.45em;

  article {
    min-width: 0;
    padding: 0.62em 0.65em;
    background: linear-gradient(145deg, rgba(255, 255, 255, 0.025), transparent);
    border: 1px solid var(--c-border);
    border-top-color: var(--c-border-gold);
    border-radius: 3px;
  }

  span,
  small {
    display: block;
    color: var(--c-text-dim);
    font-size: 0.65em;
  }

  strong {
    display: block;
    margin: 0.12em 0;
    color: var(--c-primary);
    font-size: 1.02em;
    overflow-wrap: anywhere;
  }
}

.overview-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
  gap: 0.55em;
  margin-top: 0.55em;
}

.info-block {
  min-width: 0;
  padding: 0.7em;
  background: rgba(0, 0, 0, 0.16);
  border: 1px solid var(--c-border);
  border-radius: 4px;

  dl, p { margin: 0; }

  dl > div {
    display: grid;
    grid-template-columns: 5.2em minmax(0, 1fr);
    gap: 0.55em;
    padding: 0.35em 0;
    border-bottom: 1px dashed rgba(216, 193, 136, 0.1);
  }

  dl > div:last-child { border-bottom: 0; }
  dt { color: var(--c-text-dim); font-size: 0.72em; }
  dd { margin: 0; color: var(--c-text); font-size: 0.8em; overflow-wrap: anywhere; }
}

.block-title {
  display: flex;
  align-items: center;
  gap: 0.35em;
  margin-bottom: 0.42em;
  color: var(--c-primary);
  font-size: 0.78em;
  letter-spacing: 0.08em;

  > span { display: inline-flex; align-items: center; gap: 0.35em; }
}

.foundation-edit { margin-left: auto; min-height: 2.15em; }

.status-block > p {
  min-height: 3.1em;
  color: var(--c-text-muted);
  font-size: 0.8em;
  line-height: 1.65;
}

.receipt {
  margin-top: 0.55em;
  padding: 0.45em 0.55em;
  background: rgba(216, 193, 136, 0.05);
  border-left: 2px solid var(--c-primary-dim);

  span { color: var(--c-primary-dim); font-size: 0.66em; }
  p { margin-top: 0.18em; color: var(--c-text); font-size: 0.74em; }
  &.muted p { color: var(--c-text-dim); }
}

.feature-banner {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 0.7em;
  margin-top: 0.55em;
  padding: 0.65em 0.75em;
  background:
    radial-gradient(circle at 10% 50%, rgba(168, 136, 212, 0.12), transparent 34%),
    rgba(168, 136, 212, 0.035);
  border: 1px solid color-mix(in srgb, var(--c-luck) 22%, var(--c-border));
  border-radius: 4px;

  span { color: var(--c-luck); font-size: 0.65em; }
  h3 { margin: 0.05em 0; color: var(--c-text); font-size: 0.92em; }
  p { margin: 0; color: var(--c-text-muted); font-size: 0.72em; line-height: 1.5; }
  > small { color: var(--c-text-dim); font-size: 0.62em; text-align: right; }
}

.feature-edit {
  min-height: 2.5em;
  padding: 0.35em 0.6em;
  color: var(--c-luck);
  background: rgba(168, 136, 212, 0.08);
  border: 1px solid color-mix(in srgb, var(--c-luck) 45%, var(--c-border));
  border-radius: 3px;
  font: inherit;
  font-size: 0.66em;
  cursor: pointer;
}

.feature-glyph {
  width: 2.6em;
  height: 2.6em;
  display: grid;
  place-items: center;
  color: var(--c-luck);
  border: 1px solid color-mix(in srgb, var(--c-luck) 35%, transparent);
  transform: rotate(45deg);
  > * { transform: rotate(-45deg); }
}

.domain-layout {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: 0.65em;
}

.sect-art-column {
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-self: stretch;
  gap: 0.65em;
}

.sect-art-title {
  position: relative;
  min-width: 0;
  min-height: 3.1em;
  display: grid;
  grid-template-columns: auto minmax(1.8em, 1fr) auto minmax(1.8em, 1fr) auto;
  align-items: center;
  gap: 0.72em;
  padding: 0.45em 1em 0.15em;
  color: var(--c-text-dim);
  user-select: none;

  i {
    height: 1px;
    background: linear-gradient(90deg, transparent, rgba(216, 193, 136, 0.32));
  }

  i:nth-of-type(2) { transform: scaleX(-1); }

  strong {
    min-width: 0;
    color: var(--c-text-muted);
    font-size: 0.84em;
    font-weight: 500;
    letter-spacing: 0.28em;
    text-indent: 0.28em;
    text-align: center;
    white-space: nowrap;
  }
}

.sect-art-title-add {
  position: absolute;
  right: 0.35em;
  top: 50%;
  width: 2em;
  height: 2em;
  display: grid;
  place-items: center;
  padding: 0;
  color: var(--c-text-dim);
  background: transparent;
  border: 1px solid transparent;
  border-radius: 50%;
  transform: translateY(-50%);
  cursor: pointer;

  &:hover,
  &:focus-visible {
    color: var(--c-primary);
    border-color: var(--c-border-gold);
    outline: none;
  }
}

.sect-art-title-ornament {
  color: rgba(216, 193, 136, 0.34);
  font-size: 0.62em;
  letter-spacing: 0.2em;
  white-space: nowrap;
}

.sect-illustration {
  --sect-art-ratio: 16 / 9;
  position: relative;
  width: 100%;
  aspect-ratio: var(--sect-art-ratio);
  max-height: 34em;
  min-height: 0;
  margin: 0;
  justify-self: center;
  overflow: hidden;
  background:
    radial-gradient(circle at 50% 42%, rgba(216, 193, 136, 0.1), transparent 42%),
    linear-gradient(145deg, rgba(8, 12, 18, 0.97), rgba(20, 25, 34, 0.94));
  border: 1px solid var(--c-border);
  border-radius: 5px;

  > img {
    width: 100%;
    height: 100%;
    display: block;
    object-fit: contain;
    object-position: center;
  }

}

.sect-art-gallery {
  min-width: 0;
  padding: 0.58em;
  background: rgba(4, 7, 11, 0.24);
  border: 1px solid var(--c-border);
  border-radius: 4px;

  > header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.48em;
    color: var(--c-text-muted);
    font-size: 0.68em;

    small { color: var(--c-text-dim); }
  }
}

.sect-art-gallery-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(6.3em, 1fr));
  gap: 0.48em;

  button {
    position: relative;
    min-width: 0;
    padding: 0;
    overflow: hidden;
    aspect-ratio: 16 / 9;
    background: #080b10;
    border: 1px solid var(--c-border);
    border-radius: 3px;
    cursor: pointer;

    img { width: 100%; height: 100%; display: block; object-fit: cover; }
    span {
      position: absolute;
      right: 0.28em;
      bottom: 0.22em;
      min-width: 1.45em;
      padding: 0.12em 0.3em;
      color: var(--c-text);
      background: rgba(4, 7, 11, 0.82);
      border-radius: 2px;
      font-size: 0.62em;
    }

    &.active { border-color: var(--c-primary); box-shadow: inset 0 0 0 1px var(--c-primary-dim); }
    &:focus-visible { outline: 2px solid var(--c-primary); outline-offset: 2px; }
  }
}

.sect-illustration-edit {
  position: absolute;
  z-index: 3;
  top: 0.55em;
  right: 0.55em;
  width: 2.15em;
  height: 2.15em;
  display: grid;
  place-items: center;
  padding: 0;
  color: rgba(245, 235, 215, 0.68);
  background: rgba(5, 8, 12, 0.62);
  border: 1px solid rgba(216, 193, 136, 0.22);
  border-radius: 50%;
  cursor: pointer;
  backdrop-filter: blur(5px);
  transition: color 0.18s, border-color 0.18s, background 0.18s;

  &:hover,
  &:focus-visible {
    color: var(--c-primary);
    background: rgba(5, 8, 12, 0.86);
    border-color: var(--c-primary-dim);
    outline: none;
  }
}

.sect-illustration-empty {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 0.42em;
  color: var(--c-text-dim);
  background:
    linear-gradient(135deg, transparent 49.8%, rgba(216, 193, 136, 0.05) 50%, transparent 50.2%),
    linear-gradient(45deg, transparent 49.8%, rgba(216, 193, 136, 0.04) 50%, transparent 50.2%);

  strong {
    color: var(--c-primary);
    font-size: 1em;
    letter-spacing: 0.12em;
  }

  span {
    font-size: 0.66em;
    letter-spacing: 0.08em;
  }
}

.domain-map {
  position: relative;
  width: min(100%, 32em);
  aspect-ratio: 1;
  min-height: 0;
  justify-self: center;
  overflow: hidden;
  background:
    radial-gradient(circle at 50% 50%, rgba(216, 193, 136, 0.07), transparent 28%),
    repeating-radial-gradient(circle at center, transparent 0 3.8em, rgba(216, 193, 136, 0.055) 3.9em 4em),
    linear-gradient(145deg, rgba(8, 12, 18, 0.94), rgba(20, 25, 34, 0.94));
  border: 1px solid var(--c-border);
  border-radius: 5px;
}

.map-rings {
  position: absolute;
  inset: 11%;
  border: 1px dashed rgba(216, 193, 136, 0.16);
  border-radius: 50%;
  transform: rotate(-8deg);
  &::before, &::after {
    content: '';
    position: absolute;
    inset: 18%;
    border: 1px solid rgba(216, 193, 136, 0.08);
    border-radius: 50%;
  }
  &::after { inset: 38%; border-style: dashed; }
}

.zone-node {
  position: absolute;
  z-index: 2;
  width: 4.6em;
  height: 4.6em;
  min-height: 0;
  aspect-ratio: 1;
  display: grid;
  place-items: center;
  gap: 0.18em;
  padding: 0.35em;
  color: var(--c-text-muted);
  background: rgba(18, 23, 31, 0.94);
  border: 1px solid var(--c-border);
  border-radius: 50%;
  font: inherit;
  cursor: pointer;
  transform: translate(-50%, -50%);
  transition: color 0.18s, border-color 0.18s, transform 0.18s, box-shadow 0.18s;

  &:hover, &:focus-visible, &.active {
    color: var(--c-primary);
    border-color: var(--c-primary-dim);
    outline: none;
    transform: translate(-50%, -50%) scale(1.08);
    box-shadow: 0 0 18px rgba(216, 193, 136, 0.12);
  }

  &.feature {
    color: var(--c-luck);
    border-color: color-mix(in srgb, var(--c-luck) 40%, transparent);
  }
}

.zone-mark { line-height: 1; }
.zone-name { font-size: 0.68em; white-space: nowrap; }

.organization-chart {
  position: relative;
  width: min(100%, 32em);
  aspect-ratio: 1;
  min-height: 0;
  justify-self: center;
  overflow: hidden;
  background:
    radial-gradient(circle at 50% 52%, rgba(216, 193, 136, 0.075), transparent 30%),
    linear-gradient(145deg, rgba(8, 12, 18, 0.97), rgba(20, 25, 34, 0.94));
  border: 1px solid var(--c-border);
  border-radius: 5px;
}

.organization-chart-heading {
  position: absolute;
  z-index: 3;
  top: 4.5%;
  left: 6%;
  right: 6%;
  text-align: center;
  pointer-events: none;

  span {
    display: block;
    color: var(--c-text-dim);
    font-size: 0.58em;
    letter-spacing: 0.18em;
  }

  strong {
    display: block;
    margin-top: 0.08em;
    color: var(--c-primary);
    font-size: 0.86em;
    letter-spacing: 0.08em;
  }

  p {
    margin: 0.18em auto 0;
    max-width: 34em;
    color: var(--c-text-dim);
    font-size: 0.56em;
    line-height: 1.45;
  }
}

.organization-links {
  position: absolute;
  inset: 23% 12% 9%;
  border: 1px dashed rgba(216, 193, 136, 0.16);
  border-radius: 50%;
  pointer-events: none;

  &::before,
  &::after {
    content: '';
    position: absolute;
    inset: 12%;
    border: 1px solid rgba(216, 193, 136, 0.08);
    border-radius: inherit;
  }

  &::after {
    inset: 38%;
    border-style: dashed;
  }
}

.organization-chart[data-mode='mercantile'] .organization-links {
  inset: 25% 15% 8%;
  border: 0;
  border-radius: 0;
  background:
    linear-gradient(90deg, transparent 49.8%, rgba(216, 193, 136, 0.18) 50%, transparent 50.2%),
    linear-gradient(90deg, transparent 10%, rgba(216, 193, 136, 0.12) 10% 90%, transparent 90%) 50% 62% / 100% 1px no-repeat;

  &::before,
  &::after { display: none; }
}

.organization-chart[data-mode='imperial'] .organization-links {
  border-color: rgba(216, 193, 136, 0.2);
  border-style: solid;
}

.organization-chart[data-mode='network'] .organization-links {
  border-color: color-mix(in srgb, var(--c-luck) 28%, transparent);
  transform: rotate(-8deg);
}

.organization-chart[data-mode='clan'] .organization-links {
  border-color: rgba(111, 179, 154, 0.2);
}

.organization-node {
  position: absolute;
  z-index: 2;
  width: 5.25em;
  min-width: 0;
  min-height: 3.15em;
  display: grid;
  place-content: center;
  gap: 0.08em;
  padding: 0.35em 0.42em;
  color: var(--c-text-muted);
  background: rgba(13, 17, 24, 0.96);
  border: 1px solid var(--c-border);
  border-radius: 999px;
  font: inherit;
  text-align: center;
  cursor: pointer;
  transform: translate(-50%, -50%);
  transition: color 0.18s, border-color 0.18s, transform 0.18s, box-shadow 0.18s;

  span {
    font-size: 0.68em;
    white-space: nowrap;
  }

  small {
    color: var(--c-text-dim);
    font-size: 0.5em;
    letter-spacing: 0.08em;
  }

  &:hover,
  &:focus-visible,
  &.active {
    color: var(--c-primary);
    border-color: var(--c-primary-dim);
    outline: none;
    transform: translate(-50%, -50%) scale(1.06);
    box-shadow: 0 0 16px rgba(216, 193, 136, 0.13);
  }

  &.central {
    width: 5.8em;
    min-height: 5.8em;
    color: var(--c-primary);
    border-radius: 50%;
    border-color: var(--c-border-gold);
    background: radial-gradient(circle, rgba(216, 193, 136, 0.12), rgba(12, 16, 23, 0.98) 68%);
  }
}

.organization-chart[data-mode='mercantile'] .organization-node.central {
  width: 6.6em;
  min-height: 3.5em;
  border-radius: 4px 4px 45% 45%;
}

.organization-chart[data-mode='network'] .organization-node:not(.central) {
  border-color: color-mix(in srgb, var(--c-luck) 24%, var(--c-border));
}

.zone-detail {
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding: 0.75em;
  background: rgba(0, 0, 0, 0.17);
  border: 1px solid var(--c-border);
  border-radius: 5px;

  > p {
    margin: 0.7em 0;
    color: var(--c-text-muted);
    font-size: 0.79em;
    line-height: 1.7;
    overflow-wrap: anywhere;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    justify-content: space-between;
    gap: 0.5em;
    padding: 0.48em 0;
    border-top: 1px dashed rgba(216, 193, 136, 0.12);
    font-size: 0.76em;
  }

  li small { color: var(--c-text-dim); }
}

.zone-detail-head {
  display: flex;
  justify-content: space-between;
  gap: 0.5em;
  align-items: flex-start;
  padding-bottom: 0.55em;
  border-bottom: 1px solid var(--c-border-gold);
  span { color: var(--c-text-dim); font-size: 0.65em; }
  h3 { margin: 0.06em 0 0; color: var(--c-primary); font-size: 1em; }

  &.compact {
    margin-top: 0.55em;
  }
}

.zone-selector {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  align-items: center;
  gap: 0.32em;
  min-width: 0;
  padding-bottom: 0.58em;
  border-bottom: 1px solid var(--c-border-gold);

  button {
    width: 100%;
    min-width: 0;
    min-height: 2.1em;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.28em;
    padding: 0.32em 0.6em;
    color: var(--c-text-muted);
    background: rgba(255, 255, 255, 0.018);
    border: 1px solid var(--c-border);
    border-radius: 999px;
    font: inherit;
    font-size: 0.68em;
    cursor: pointer;
    transition: color 0.18s, border-color 0.18s, background 0.18s;
  }

  button:hover,
  button:focus-visible,
  button.active {
    color: var(--c-primary);
    background: rgba(216, 193, 136, 0.08);
    border-color: var(--c-primary-dim);
    outline: none;
  }

  button.feature {
    color: var(--c-luck);
    border-color: color-mix(in srgb, var(--c-luck) 35%, transparent);
  }
}

@media (max-width: 560px) {
  .zone-selector { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .sect-art-title { gap: 0.4em; padding-inline: 0.35em; }
  .sect-art-title-ornament { display: none; }
  .sect-art-title { grid-template-columns: minmax(1.2em, 1fr) auto minmax(1.2em, 1fr); }
}

.zone-empty {
  padding: 0.75em 0;
  color: var(--c-text-dim);
  font-size: 0.74em;
  font-style: italic;
}

.personnel-chart {
  margin-top: 0.75em;
  padding-top: 0.75em;
  border-top: 1px solid var(--c-border-gold);
}

.personnel-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 0.6em;
  margin-bottom: 0.5em;

  span {
    display: block;
    color: var(--c-text-dim);
    font-size: 0.6em;
    letter-spacing: 0.12em;
  }

  h4 {
    margin: 0.08em 0 0;
    color: var(--c-primary);
    font-size: 1em;
    letter-spacing: 0.08em;
  }

  > small {
    color: var(--c-text-dim);
    font-size: 0.7em;
  }
}

.personnel-tree {
  position: relative;
  display: grid;
  gap: 0.34em;
  margin: 0;
  padding: 0 0 0 0.7em;
  list-style: none;

  &::before {
    content: '';
    position: absolute;
    top: 0.75em;
    bottom: 0.75em;
    left: 0.18em;
    width: 1px;
    background: linear-gradient(var(--c-primary-dim), rgba(216, 193, 136, 0.08));
  }

  li {
    position: relative;
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: 0.5em;
    min-width: 0;
    min-height: 2.75em;
    padding: 0.48em 0.58em 0.48em 0.78em;
    border: 1px solid rgba(216, 193, 136, 0.1);
    border-radius: 3px;
    background: rgba(9, 12, 17, 0.42);

    div {
      min-width: 0;
      display: grid;
      grid-template-columns: 7em minmax(0, 1fr);
      align-items: baseline;
      gap: 0.6em;
    }

    small {
      color: var(--c-primary-dim);
      font-size: 1em;
      line-height: 1.35;
      overflow-wrap: anywhere;
    }

    strong {
      min-width: 0;
      color: var(--c-text);
      font-size: 1em;
      font-weight: 500;
      overflow-wrap: anywhere;
    }

    em {
      color: var(--c-text-dim);
      font-size: 0.74em;
      font-style: normal;
      white-space: nowrap;
    }
  }

  li.personnel-head {
    border-color: rgba(216, 193, 136, 0.25);
    background: linear-gradient(90deg, rgba(216, 193, 136, 0.09), rgba(9, 12, 17, 0.42));
  }

  li.personnel-player {
    border-color: color-mix(in srgb, var(--c-luck) 30%, transparent);
  }
}

.personnel-node {
  position: absolute;
  z-index: 1;
  left: -0.66em;
  width: 0.42em;
  height: 0.42em;
  border: 1px solid var(--c-primary-dim);
  border-radius: 50%;
  background: var(--c-bg-alt);
  box-shadow: 0 0 5px rgba(216, 193, 136, 0.2);
}

.personnel-empty,
.personnel-note {
  margin: 0;
  color: var(--c-text-dim);
  font-size: 0.65em;
  line-height: 1.5;
}

.personnel-note {
  margin-top: 0.45em;
  font-size: 0.7em;
}

.build-toolbar,
.relation-summary {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.7em;
  margin-bottom: 0.6em;
  padding: 0.58em 0.68em;
  background: rgba(216, 193, 136, 0.045);
  border: 1px solid var(--c-border);
  border-left-color: var(--c-primary-dim);

  span { color: var(--c-primary); font-size: 0.76em; }
  p { margin: 0.15em 0 0; color: var(--c-text-muted); font-size: 0.69em; }
}

.stone-balance {
  display: inline-flex;
  align-items: center;
  gap: 0.35em;
  flex-shrink: 0;
  color: var(--c-warn);
  span { color: inherit; white-space: nowrap; }
}

.dependency-warning {
  display: flex;
  align-items: center;
  gap: 0.45em;
  margin-bottom: 0.6em;
  padding: 0.55em 0.7em;
  color: var(--c-warn);
  background: rgba(217, 164, 65, 0.06);
  border: 1px solid rgba(217, 164, 65, 0.22);
  font-size: 0.74em;
}

.fund-console {
  display: grid;
  grid-template-columns: minmax(12em, 1fr) minmax(10em, 0.75fr) auto auto;
  align-items: end;
  gap: 0.5em;
  margin-bottom: 0.6em;
  padding: 0.62em 0.68em;
  background: rgba(0, 0, 0, 0.15);
  border: 1px solid var(--c-border);
  border-radius: 4px;

  label {
    display: grid;
    gap: 0.28em;
    color: var(--c-text-muted);
    font-size: 0.7em;
  }

  input,
  select {
    width: 100%;
    min-width: 0;
    min-height: 2.75em;
    padding: 0.35em 0.5em;
    color: var(--c-text);
    background: rgba(4, 7, 11, 0.72);
    border: 1px solid var(--c-border);
    border-radius: 3px;
    font: inherit;

    &:focus-visible {
      border-color: var(--c-primary);
      outline: 1px solid var(--c-primary-dim);
    }
  }

  .contribution-input {
    display: grid;
    grid-template-columns: minmax(6em, 0.45fr) minmax(9em, 1fr);
    gap: 0.35em;
  }

  > button {
    min-height: 2.75em;
    padding: 0.4em 0.75em;
    color: var(--c-primary);
    background: rgba(216, 193, 136, 0.06);
    border: 1px solid var(--c-primary-dim);
    border-radius: 3px;
    font: inherit;
    font-size: 0.7em;
    white-space: nowrap;
    cursor: pointer;

    &:disabled {
      color: var(--c-text-dim);
      border-color: var(--c-border);
      cursor: not-allowed;
    }
  }
}

.fund-summary {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.45em;

  div {
    padding: 0.4em 0.5em;
    border-left: 2px solid var(--c-primary-dim);
    background: rgba(216, 193, 136, 0.035);
  }

  span {
    display: block;
    color: var(--c-text-dim);
    font-size: 0.62em;
  }

  strong {
    display: block;
    margin-top: 0.08em;
    color: var(--c-primary);
    font-size: 0.82em;
  }
}

.fund-ledger {
  margin-bottom: 0.6em;
  padding: 0.58em 0.68em;
  background: rgba(0, 0, 0, 0.12);
  border: 1px solid var(--c-border);
  border-radius: 4px;
}

.fund-ledger-title {
  margin-bottom: 0.35em;
  color: var(--c-primary);
  font-size: 0.72em;
}

.fund-ledger-row {
  display: grid;
  grid-template-columns: minmax(7em, auto) auto minmax(10em, 1fr) auto auto;
  gap: 0.5em;
  align-items: baseline;
  padding: 0.3em 0;
  border-top: 1px dashed rgba(216, 193, 136, 0.1);
  color: var(--c-text-muted);
  font-size: 0.66em;

  strong { color: var(--c-text); }
  b { color: var(--c-danger); }
  b[data-positive='true'] { color: var(--c-primary); }
  small { color: var(--c-text-dim); white-space: nowrap; }
}

.fund-ledger-source {
  min-width: 0;
  overflow-wrap: anywhere;
}

.building-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(13.5em, 1fr));
  gap: 0.5em;
}

.building-card {
  min-width: 0;
  padding: 0.65em;
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.025), rgba(0, 0, 0, 0.09));
  border: 1px solid var(--c-border);
  border-radius: 4px;

  &[data-state='受损'], &[data-state='封闭'], &[data-state='被毁'] {
    border-color: rgba(196, 102, 91, 0.35);
  }

  > button {
    width: 100%;
    min-height: 2.7em;
    margin-top: 0.5em;
    color: var(--c-primary);
    background: rgba(216, 193, 136, 0.06);
    border: 1px solid var(--c-primary-dim);
    border-radius: 3px;
    font: inherit;
    font-size: 0.74em;
    cursor: pointer;
  }

  > button:hover:not(:disabled), > button:focus-visible:not(:disabled) {
    background: rgba(216, 193, 136, 0.13);
    outline: 1px solid var(--c-primary);
  }

  > button:disabled {
    color: var(--c-text-dim);
    background: rgba(0, 0, 0, 0.12);
    border-color: var(--c-border);
    cursor: not-allowed;
  }
}

.building-description,
.building-effect {
  margin: 0.42em 0 0;
  color: var(--c-text-muted);
  font-size: 0.66em;
  line-height: 1.55;
}

.building-effect {
  padding-top: 0.35em;
  border-top: 1px dashed rgba(216, 193, 136, 0.12);
  strong { color: var(--c-primary); font-weight: 500; }
  &.next { color: var(--c-text-dim); }
}

.building-head {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.45em;
  h3 { margin: 0; color: var(--c-text); font-size: 0.85em; overflow-wrap: anywhere; }
  small { color: var(--c-text-dim); font-size: 0.65em; }
}

.building-icon {
  width: 2em;
  height: 2em;
  display: grid;
  place-items: center;
  color: var(--c-primary);
  background: rgba(216, 193, 136, 0.06);
  border: 1px solid var(--c-border-gold);
  border-radius: 3px;
}

.level-chip {
  color: var(--c-primary-dim);
  font-size: 0.68em;
  font-variant-numeric: tabular-nums;
}

.level-track {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 0.22em;
  margin: 0.5em 0 0.4em;
  i {
    height: 0.23em;
    background: var(--c-border);
    border-radius: 999px;
  }
  i.filled { background: linear-gradient(90deg, var(--c-primary-dim), var(--c-primary)); }
}

.building-meta {
  display: flex;
  justify-content: space-between;
  gap: 0.5em;
  color: var(--c-text-muted);
  font-size: 0.66em;
}

.build-reason {
  margin: 0.35em 0 0;
  color: var(--c-text-dim);
  font-size: 0.62em;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.relation-list {
  display: grid;
  gap: 0.45em;

  article {
    padding: 0.62em 0.7em;
    background: rgba(0, 0, 0, 0.15);
    border: 1px solid var(--c-border);
    border-radius: 4px;
  }

  article > p {
    margin: 0.4em 0 0;
    color: var(--c-text-muted);
    font-size: 0.72em;
    overflow-wrap: anywhere;
  }
}

.relation-line {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto auto;
  align-items: center;
  gap: 0.5em;
  .relation-target { color: var(--c-text); font-size: 0.82em; overflow-wrap: anywhere; }
  strong { color: var(--c-primary); font-size: 0.76em; font-variant-numeric: tabular-nums; }
  small { color: var(--c-text-dim); font-size: 0.62em; }
}

.relation-tier {
  padding: 0.07em 0.45em;
  border: 1px solid var(--c-border);
  border-radius: 999px;
  font-size: 0.66em;
  &[data-tone='danger'] { color: var(--c-danger); border-color: rgba(196, 102, 91, 0.35); }
  &[data-tone='warn'] { color: var(--c-warn); border-color: rgba(217, 164, 65, 0.35); }
  &[data-tone='positive'] { color: var(--c-accent); border-color: rgba(111, 179, 154, 0.35); }
}

.relation-axis {
  position: relative;
  height: 0.35em;
  margin-top: 0.48em;
  background: linear-gradient(90deg, rgba(196, 102, 91, 0.5), var(--c-border) 50%, rgba(111, 179, 154, 0.55));
  border-radius: 999px;
  i { position: absolute; left: 50%; top: -0.14em; width: 1px; height: 0.65em; background: var(--c-text-dim); }
  b {
    position: absolute;
    top: 50%;
    width: 0.62em;
    height: 0.62em;
    background: var(--c-primary);
    border: 2px solid var(--c-bg);
    border-radius: 50%;
    box-shadow: 0 0 6px rgba(216, 193, 136, 0.45);
    transform: translate(-50%, -50%);
  }
}

.empty-state {
  min-height: 10em;
  display: grid;
  place-items: center;
  align-content: center;
  gap: 0.3em;
  color: var(--c-text-dim);
  text-align: center;
  border: 1px dashed var(--c-border);
  strong { color: var(--c-text-muted); font-size: 0.82em; }
  span { font-size: 0.7em; }
}

.confirm-layer {
  position: fixed;
  z-index: 1000;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 1em;
  background: rgba(3, 5, 8, 0.82);
  backdrop-filter: blur(5px);
}

.confirm-dialog {
  position: relative;
  width: min(28em, 100%);
  max-height: min(34em, calc(100% - 1em));
  overflow-y: auto;
  padding: 1.15em;
  color: var(--c-text);
  background:
    radial-gradient(circle at 10% 0%, rgba(216, 193, 136, 0.1), transparent 36%),
    var(--c-surface);
  border: 1px solid var(--c-primary-dim);
  border-radius: 5px;
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.6);
  outline: none;

  h3 { margin: 0.2em 2em 0.7em 0; color: var(--c-primary); font-size: 1.05em; }
  > p { color: var(--c-text-muted); font-size: 0.74em; line-height: 1.6; }
  dl { margin: 0; padding: 0.55em 0; border-block: 1px solid var(--c-border); }
  dl > div { display: flex; justify-content: space-between; gap: 1em; padding: 0.25em 0; }
  dt { color: var(--c-text-dim); font-size: 0.72em; }
  dd { margin: 0; color: var(--c-text); font-size: 0.76em; text-align: right; }
}

.dialog-kicker { color: var(--c-text-dim); font-size: 0.66em; letter-spacing: 0.12em; }
.dialog-close {
  position: absolute;
  top: 0.7em;
  right: 0.7em;
  width: 2.4em;
  height: 2.4em;
  display: grid;
  place-items: center;
  color: var(--c-text-muted);
  background: transparent;
  border: 1px solid var(--c-border);
  border-radius: 3px;
  cursor: pointer;
}

.dialog-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5em;
  margin-top: 0.8em;
  button {
    min-height: 2.9em;
    color: var(--c-text-muted);
    background: rgba(0, 0, 0, 0.2);
    border: 1px solid var(--c-border);
    border-radius: 3px;
    font: inherit;
    font-size: 0.75em;
    cursor: pointer;
  }
  button.primary { color: var(--c-primary); border-color: var(--c-primary-dim); background: rgba(216, 193, 136, 0.08); }
}

.feature-field {
  display: grid;
  gap: 0.35em;
  margin: 0.7em 0;
  color: var(--c-text-muted);
  font-size: 0.74em;
  input, textarea {
    width: 100%;
    box-sizing: border-box;
    padding: 0.55em 0.6em;
    color: var(--c-text);
    background: rgba(0, 0, 0, 0.22);
    border: 1px solid var(--c-border);
    border-radius: 3px;
    font: inherit;
    resize: vertical;
  }
}

.sect-notice {
  position: sticky;
  z-index: 10;
  bottom: 0.4em;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.45em;
  margin-top: 0.6em;
  padding: 0.55em 0.65em;
  color: var(--c-accent);
  background: color-mix(in srgb, var(--c-surface) 92%, black);
  border: 1px solid rgba(111, 179, 154, 0.35);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
  font-size: 0.73em;
  &[data-kind='error'] { color: var(--c-danger); border-color: rgba(196, 102, 91, 0.4); }
  button { color: inherit; background: transparent; border: 0; cursor: pointer; }
}

@keyframes page-in {
  from { opacity: 0; transform: translateY(0.25em); }
}

@media (max-width: 640px) {
  .metric-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .overview-grid, .domain-layout { grid-template-columns: 1fr; }
  .fund-console { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .sect-art-column, .domain-map, .organization-chart { width: min(100%, 25em); justify-self: center; }
  .zone-detail { min-height: 9em; }
}

@media (max-width: 420px) {
  .sect-hero { grid-template-columns: auto minmax(0, 1fr); }
  .fame-orbit { grid-column: 1 / -1; width: 100%; aspect-ratio: auto; min-height: 2.8em; border-radius: 4px; background: linear-gradient(90deg, rgba(216, 193, 136, 0.15) var(--fame), rgba(42, 47, 58, 0.5) 0); }
  .sect-tabs { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .feature-banner { grid-template-columns: auto minmax(0, 1fr); }
  .feature-banner > small { grid-column: 2; text-align: left; }
  .feature-edit { grid-column: 2; justify-self: start; }
  .build-toolbar, .relation-summary { align-items: flex-start; flex-direction: column; }
  .fund-console { grid-template-columns: 1fr; align-items: stretch; }
  .building-grid { grid-template-columns: 1fr; }
  .relation-line { grid-template-columns: minmax(0, 1fr) auto auto; }
  .relation-line small { grid-column: 1 / -1; }
}

@media (prefers-reduced-motion: reduce) {
  .sect-page, .zone-node, .organization-node { animation: none; transition: none; }
}
</style>

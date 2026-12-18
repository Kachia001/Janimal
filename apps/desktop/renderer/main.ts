import { createApp } from 'vue'
import 'pretendard/dist/web/variable/pretendardvariable.css'
import '~/assets/main.css'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Textarea } from '~/components/ui/textarea'
import {
  Accordion,
  AccordionItem,
  AccordionContent,
  AccordionTrigger,
} from '~/components/ui/accordion'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogDescription,
  DialogTitle,
} from '~/components/ui/dialog'
import ChatAvatar from '~/components/ChatAvatar.vue'
import ChatCenterAvatar from '~/components/ChatCenterAvatar.vue'
import ChatGreetingBubble from '~/components/ChatGreetingBubble.vue'
import ChatMessages from '~/components/ChatMessages.vue'
import RequestProgress from '~/components/RequestProgress.vue'
import ApplicationSummary from '~/components/ApplicationSummary.vue'
import DesktopApp from './DesktopApp.vue'
import { run, state, feedback } from './workspace'

async function mount() {
  Object.assign(state, await run('init'))
  const app = createApp(DesktopApp)
  const components = {
    ChatAvatar,
    ChatCenterAvatar,
    ChatGreetingBubble,
    ChatMessages,
    RequestProgress,
    ApplicationSummary,
    UiButton: Button,
    UiInput: Input,
    UiTextarea: Textarea,
    UiAccordion: Accordion,
    UiAccordionItem: AccordionItem,
    UiAccordionContent: AccordionContent,
    UiAccordionTrigger: AccordionTrigger,
    UiDialog: Dialog,
    UiDialogContent: DialogContent,
    UiDialogHeader: DialogHeader,
    UiDialogDescription: DialogDescription,
    UiDialogTitle: DialogTitle,
  }
  for (const [name, component] of Object.entries(components)) app.component(name, component)
  app.mount('#app')
}
mount().catch((error) => {
  document.body.textContent = feedback(error)
})

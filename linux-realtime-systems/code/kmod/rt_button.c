// SPDX-License-Identifier: GPL-2.0
/* rt_button.c - GPIO interrupt with a tiny hard handler and a threaded half. */
#include <linux/gpio/consumer.h>
#include <linux/interrupt.h>
#include <linux/ktime.h>
#include <linux/mod_devicetable.h>
#include <linux/module.h>
#include <linux/platform_device.h>
#include <linux/spinlock.h>

struct btn {
	struct gpio_desc *gpio;
	raw_spinlock_t lock;		/* taken in hard IRQ context: must stay raw */
	ktime_t stamp;
};

/* Hard IRQ context even on PREEMPT_RT: take a timestamp and get out. */
static irqreturn_t btn_hard(int irq, void *data)
{
	struct btn *b = data;

	raw_spin_lock(&b->lock);
	b->stamp = ktime_get();
	raw_spin_unlock(&b->lock);
	return IRQ_WAKE_THREAD;
}

/* Thread context, SCHED_FIFO 50: may sleep, may be preempted by our RT loop. */
static irqreturn_t btn_thread(int irq, void *data)
{
	struct btn *b = data;
	unsigned long flags;
	ktime_t t;

	raw_spin_lock_irqsave(&b->lock, flags);
	t = b->stamp;
	raw_spin_unlock_irqrestore(&b->lock, flags);
	pr_info("pressed, thread ran %lld ns after the hard IRQ\n",
		ktime_to_ns(ktime_sub(ktime_get(), t)));
	return IRQ_HANDLED;
}

static int btn_probe(struct platform_device *pdev)
{
	struct device *dev = &pdev->dev;
	struct btn *b = devm_kzalloc(dev, sizeof(*b), GFP_KERNEL);
	int irq;

	if (!b)
		return -ENOMEM;
	raw_spin_lock_init(&b->lock);
	b->gpio = devm_gpiod_get(dev, NULL, GPIOD_IN);
	if (IS_ERR(b->gpio))
		return PTR_ERR(b->gpio);
	irq = gpiod_to_irq(b->gpio);
	if (irq < 0)
		return irq;
	return devm_request_threaded_irq(dev, irq, btn_hard, btn_thread,
					 IRQF_TRIGGER_FALLING | IRQF_ONESHOT,
					 "rt-button", b);
}

static const struct of_device_id btn_of[] = { { .compatible = "book,rt-button" }, { } };
MODULE_DEVICE_TABLE(of, btn_of);

static struct platform_driver btn_drv = {
	.probe = btn_probe,
	.driver = { .name = "rt-button", .of_match_table = btn_of },
};
module_platform_driver(btn_drv);
MODULE_DESCRIPTION("Threaded interrupt example");
MODULE_LICENSE("GPL");
